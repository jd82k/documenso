import { SIGNATURE_CANVAS_DPI } from '@documenso/lib/constants/signatures';

import { Trans, useLingui } from '@lingui/react/macro';
import { Undo2 } from 'lucide-react';
import type { StrokeOptions } from 'perfect-freehand';
import type { MouseEvent, PointerEvent, TouchEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { cn } from '../../lib/utils';
import { checkSignatureValidity, getLinePath } from './helper';
import { Point } from './point';
import { SignaturePadColorPicker } from './signature-pad-color-picker';

type Size = { width: number; height: number };

/**
 * Where the drawing goes in the canvas: points of the drawing are canvas pixels as the canvas
 * first was, scaled and moved by this to the canvas as it is now.
 */
type View = { scale: number; x: number; y: number };

/**
 * The view that fits the drawing into a canvas of the given size, centred: the canvas as it
 * first was, and any line drawn outside it since (in a canvas that was larger then). So the
 * drawing is as large as it can be, and back at the first size it is where it was drawn.
 */
const fitDrawing = (first: Size, lines: Point[][], canvas: Size): View => {
  let [left, top, right, bottom] = [0, 0, first.width, first.height];

  lines.flat().forEach(({ x, y }) => {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  });

  const scale = Math.min(canvas.width / (right - left), canvas.height / (bottom - top));

  return {
    scale,
    x: (canvas.width - (right - left) * scale) / 2 - left * scale,
    y: (canvas.height - (bottom - top) * scale) / 2 - top * scale,
  };
};

export type SignaturePadDrawProps = {
  className?: string;
  value: string;
  onChange: (_signatureDataUrl: string) => void;
};

export const SignaturePadDraw = ({ className, value, onChange, ...props }: SignaturePadDrawProps) => {
  const { t } = useLingui();

  const $el = useRef<HTMLCanvasElement>(null);

  // The signature the pad opened with, drawn under the lines.
  const $image = useRef<HTMLImageElement | null>(null);
  // The canvas's size when it was first measured, and where the drawing goes in it now: the
  // canvas follows the pad's size (a phone turned, a window resized), and the drawing with it.
  const $firstSize = useRef<Size | null>(null);
  const $view = useRef<View>({ scale: 1, x: 0, y: 0 });
  const $fileInput = useRef<HTMLInputElement>(null);
  const $hasPressStartedOnPad = useRef(false);

  const [isPressed, setIsPressed] = useState(false);
  const [lines, setLines] = useState<Point[][]>([]);
  const [currentLine, setCurrentLine] = useState<Point[]>([]);
  const [isSignatureValid, setIsSignatureValid] = useState<boolean | null>(null);

  const [selectedColor, setSelectedColor] = useState('black');

  const perfectFreehandOptions = useMemo(() => {
    const size = $el.current ? Math.min($el.current.height, $el.current.width) * 0.03 : 10;

    return {
      size,
      thinning: 0.25,
      streamline: 0.5,
      smoothing: 0.5,
      end: {
        taper: size * 2,
      },
    } satisfies StrokeOptions;
  }, []);

  // A point where the pointer is, in the drawing's coordinates.
  const pointFromEvent = (event: MouseEvent | PointerEvent | TouchEvent) => {
    const point = Point.fromEvent(event, SIGNATURE_CANVAS_DPI, $el.current);
    const { scale, x, y } = $view.current;

    return new Point((point.x - x) / scale, (point.y - y) / scale, point.timestamp);
  };

  // Clears the canvas and draws the signature the pad opened with and the given lines.
  const draw = (drawnLines: Point[][]) => {
    const canvas = $el.current;
    const ctx = canvas?.getContext('2d');

    if (!canvas || !ctx) {
      return;
    }

    const { scale, x, y } = $view.current;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, x, y);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = selectedColor;

    const image = $image.current;
    const firstSize = $firstSize.current;

    if (image && firstSize) {
      ctx.drawImage(image, 0, 0, Math.min(firstSize.width, image.width), Math.min(firstSize.height, image.height));
    }

    drawnLines.forEach((line) => {
      ctx.fill(new Path2D(getLinePath(line, perfectFreehandOptions)));
    });
  };

  const onMouseDown = (event: MouseEvent | PointerEvent | TouchEvent) => {
    if (event.cancelable) {
      event.preventDefault();
    }

    setIsPressed(true);

    const point = pointFromEvent(event);

    setCurrentLine([point]);
  };

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    // Right and middle clicks can open a context menu that swallows pointerup, leaving the stroke stuck.
    if (!event.isPrimary || event.button !== 0) {
      return;
    }

    $hasPressStartedOnPad.current = true;

    onMouseDown(event);
  };

  const onMouseMove = (event: MouseEvent | PointerEvent | TouchEvent) => {
    if (event.cancelable) {
      event.preventDefault();
    }

    if (!isPressed) {
      return;
    }

    const point = pointFromEvent(event);
    const lastPoint = currentLine[currentLine.length - 1];

    if (lastPoint && point.distanceTo(lastPoint) > 5) {
      setCurrentLine([...currentLine, point]);

      // Update the canvas here to draw the lines
      draw([...lines, [...currentLine, point]]);
    }
  };

  const onMouseUp = (event: MouseEvent | PointerEvent | TouchEvent, addLine = true) => {
    if (event.cancelable) {
      event.preventDefault();
    }

    setIsPressed(false);

    const point = pointFromEvent(event);

    const newLines = [...lines];

    if (addLine && currentLine.length > 0) {
      newLines.push([...currentLine, point]);
      setCurrentLine([]);
    }

    setLines(newLines);

    if ($el.current && newLines.length > 0) {
      draw(newLines);

      const isValidSignature = checkSignatureValidity($el);

      setIsSignatureValid(isValidSignature);

      if (isValidSignature) {
        onChange?.($el.current.toDataURL());
      }
    }
  };

  const onMouseEnter = (event: MouseEvent | PointerEvent | TouchEvent) => {
    if (event.cancelable) {
      event.preventDefault();
    }

    // A press can already be held when the pad mounts (e.g. the one that opened it), so only
    // resume strokes that started on the pad.
    if ($hasPressStartedOnPad.current && 'buttons' in event && event.buttons === 1) {
      onMouseDown(event);
    }
  };

  const onMouseLeave = (event: MouseEvent | PointerEvent | TouchEvent) => {
    if (event.cancelable) {
      event.preventDefault();
    }

    if (isPressed) {
      onMouseUp(event, true);
    } else {
      onMouseUp(event, false);
    }
  };

  const onClearClick = () => {
    $image.current = null;
    draw([]);

    if ($fileInput.current) {
      $fileInput.current.value = '';
    }

    onChange('');

    setLines([]);
    setCurrentLine([]);
    setIsPressed(false);
    setIsSignatureValid(null);
  };

  const onUndoClick = () => {
    if (lines.length === 0 || !$el.current) {
      return;
    }

    const newLines = lines.slice(0, -1);
    setLines(newLines);

    // Clear and redraw the canvas
    draw(newLines);

    const isValidSignature = checkSignatureValidity($el);
    const isEmptySignature = newLines.length === 0 && !$image.current;

    setIsSignatureValid(isEmptySignature ? null : isValidSignature);
    onChange(isValidSignature ? $el.current.toDataURL() : '');
  };

  useEffect(() => {
    // Releasing outside the pad never reaches the canvas.
    const onWindowPointerUp = () => {
      $hasPressStartedOnPad.current = false;
    };

    window.addEventListener('pointerup', onWindowPointerUp);

    return () => {
      window.removeEventListener('pointerup', onWindowPointerUp);
    };
  }, []);

  // Sizes the canvas to the pad (twice as many pixels), and again whenever the pad changes size,
  // with the drawing fitted to it. Lines drawn since the pad opened make the new signature.
  const onResize = () => {
    const canvas = $el.current;

    if (!canvas) {
      return;
    }

    const size = {
      width: Math.round(canvas.clientWidth * SIGNATURE_CANVAS_DPI),
      height: Math.round(canvas.clientHeight * SIGNATURE_CANVAS_DPI),
    };

    if (!size.width || !size.height || (size.width === canvas.width && size.height === canvas.height)) {
      return;
    }

    // Setting the size clears the canvas.
    canvas.width = size.width;
    canvas.height = size.height;

    $firstSize.current ??= size;
    $view.current = fitDrawing($firstSize.current, lines, size);

    draw(lines);

    if (lines.length > 0 && checkSignatureValidity($el)) {
      onChange(canvas.toDataURL());
    }
  };

  // For the observer and the image below, which outlive this render.
  const $latest = useRef({ onResize, redraw: () => draw(lines) });
  $latest.current = { onResize, redraw: () => draw(lines) };

  useEffect(() => {
    const canvas = $el.current;

    if (!canvas) {
      return;
    }

    $latest.current.onResize();

    const observer = new ResizeObserver(() => $latest.current.onResize());
    observer.observe(canvas);

    if (value) {
      const img = new Image();

      img.onload = () => {
        $image.current = img;
        $latest.current.redraw();
      };

      img.src = value;
    }

    return () => {
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={cn('h-full w-full', className)}>
      <canvas
        data-testid="signature-pad-draw"
        ref={$el}
        className={cn('h-full w-full', {
          'dark:hue-rotate-180 dark:invert': selectedColor === 'black',
        })}
        style={{ touchAction: 'none' }}
        onPointerMove={(event) => onMouseMove(event)}
        onPointerDown={(event) => onPointerDown(event)}
        onPointerUp={(event) => onMouseUp(event)}
        onPointerLeave={(event) => onMouseLeave(event)}
        onPointerEnter={(event) => onMouseEnter(event)}
        {...props}
      />

      <SignaturePadColorPicker
        className={cn('transition-opacity duration-100', {
          'pointer-events-none opacity-0': isPressed,
        })}
        selectedColor={selectedColor}
        setSelectedColor={setSelectedColor}
      />

      <div
        className={cn('absolute right-3 bottom-3 flex gap-2 transition-opacity duration-100', {
          'pointer-events-none opacity-0': isPressed,
        })}
      >
        <button
          type="button"
          className="rounded-full p-0 text-[0.688rem] text-muted-foreground/60 ring-offset-background hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => onClearClick()}
        >
          <Trans>Clear Signature</Trans>
        </button>
      </div>

      <div
        className={cn('absolute bottom-4 left-4 flex items-center gap-2 transition-opacity duration-100', {
          'pointer-events-none opacity-0': isPressed,
        })}
      >
        {lines.length > 0 && (
          <button
            type="button"
            title={t`Undo`}
            className="rounded-full p-0 text-[0.688rem] text-muted-foreground/60 ring-offset-background hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={onUndoClick}
          >
            <Undo2 className="h-4 w-4" />
            <span className="sr-only">
              <Trans>Undo</Trans>
            </span>
          </button>
        )}

        {isSignatureValid === false && (
          <span className="text-destructive text-xs">
            <Trans>Signature is too small</Trans>
          </span>
        )}
      </div>
    </div>
  );
};
