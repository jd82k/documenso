# documenso/documenso v2.22.0, patched

This branch is the official release [v2.22.0](https://github.com/documenso/documenso/releases/tag/v2.22.0) with the fixes below, which the release does not have yet.
It is rebuilt every day from the latest release, so it is force-pushed; each fix also has a branch of its own.

## Fixes

- [A tap on the signature pad draws nothing (no dot on an i)](https://github.com/documenso/documenso/issues/3652) (branch `fix/signature-pad-tap-dot` at bdc881d53b05)
- [Turning the phone with the signature pad open, lines no longer follow the finger](https://github.com/documenso/documenso/issues/3653) (branch `fix/signature-pad-resize` at ef1bfc98df32)
- [On a phone in landscape, the signature dialogs are taller than the screen](https://github.com/documenso/documenso/issues/3654) (branch `fix/signature-dialog-landscape` at ea08d795205f)
- [Signing pages can download the 10 MB Chinese, Japanese and Korean fonts on every visit](https://github.com/documenso/documenso/issues/3656) (branch `fix/cjk-font-downloads` at 483596805cbe)
- [Changing a text field's Character Limit cuts its text at every keystroke](https://github.com/documenso/documenso/issues/3657) (branch `fix/text-field-character-limit` at 3f054297fee7)

## Docker images

For linux/amd64 and linux/arm64, tagged `latest` and `2.22.0-patched`:

- `ghcr.io/jd82k/documenso`

Use them as the official images; see the official documentation for everything else.
