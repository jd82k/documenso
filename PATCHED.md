# documenso/documenso main (2.23.0-main.d95266f5), patched

This branch is the official development version, [main at d95266f5](https://github.com/documenso/documenso/commit/d95266f5) (after the release [v2.23.0](https://github.com/documenso/documenso/releases/tag/v2.23.0)), with the fixes below, which upstream does not have yet.
It is rebuilt every day from upstream's main, so it is force-pushed; each fix also has a branch of its own.

## Fixes

- [A tap on the signature pad draws nothing (no dot on an i)](https://github.com/documenso/documenso/issues/3652) (branch `fix/signature-pad-tap-dot` at bdc881d53b05)
- [Turning the phone with the signature pad open, lines no longer follow the finger](https://github.com/documenso/documenso/issues/3653) (branch `fix/signature-pad-resize` at ef1bfc98df32)
- [On a phone in landscape, the signature dialogs are taller than the screen](https://github.com/documenso/documenso/issues/3654) (branch `fix/signature-dialog-landscape` at ea08d795205f)
- [Signing pages can download the 10 MB Chinese, Japanese and Korean fonts on every visit](https://github.com/documenso/documenso/issues/3656) (branch `fix/cjk-font-downloads` at 5c6948bb0016)
- [Changing a text field's Character Limit cuts its text at every keystroke](https://github.com/documenso/documenso/issues/3657) (branch `fix/text-field-character-limit` at 3f054297fee7)
- [On a phone in landscape, the signing panel is taller than the screen and cannot scroll](https://github.com/documenso/documenso/issues/3655) (branch `fix/mobile-signing-panel-scroll` at 13bb0394515f)
- [Deleting a document, sealing it or sending it leaves the PDF it no longer uses in the database](https://github.com/jd82k/documenso/tree/fix/delete-document-data) (branch `fix/delete-document-data` at 688a63aa9f1c)
- [Record a document signed on paper through the API: the scan, sealed, completed, nobody emailed](https://github.com/jd82k/documenso/tree/feat/paper-signed-documents) (branch `feat/paper-signed-documents` at 168538525311)
- [Send a completed document again to chosen recipients, from the API or the document page](https://github.com/jd82k/documenso/tree/feat/resend-completed-document) (branch `feat/resend-completed-document` at b47ca7255eef)
- [A reminder to the first signer of a document signed in order leaves the later signers' links to expire](https://github.com/jd82k/documenso/tree/feat/resend-renews-waiting-recipients) (branch `feat/resend-renews-waiting-recipients` at b82f07f40c25)
- [With sender details off, the cancel, delete, recipient removed and rejection emails still name the document owner](https://github.com/jd82k/documenso/tree/fix/sender-details-in-every-email) (branch `fix/sender-details-in-every-email` at 49967abfd01c)
- [Send the emails meant for a document owner to the team email, when the team has one](https://github.com/jd82k/documenso/tree/feat/owner-emails-to-team-email) (branch `feat/owner-emails-to-team-email` at b2022c653d4b)
- [Let the two rejection emails, to the owner and to the recipient, each be turned off](https://github.com/jd82k/documenso/tree/feat/rejection-email-settings) (branch `feat/rejection-email-settings` at ed3b18667bdd)

## Docker images

For linux/amd64 and linux/arm64, tagged `latest` and `2.23.0-main.d95266f5-patched`:

- `ghcr.io/jd82k/documenso`

Use them as the official images; see the official documentation for everything else.
