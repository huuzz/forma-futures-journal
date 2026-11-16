<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Releasing app updates

For every Forma app update, build and verify the Windows executable and publish the matching source to the GitHub showcase at `huuzz/forma-futures-journal` on `main`.

Use the canonical `../Forma Journal/Forma Journal.exe` for the installed build so the desktop shortcut and `Start Journal.cmd` open the same version. If Windows locks the old executable, stage the build separately and replace the canonical executable after the old window closes. Verify the existing **Forma Journal** desktop shortcut targets the verified executable and confirm the GitHub branch contains the matching source commit before reporting the update complete.
