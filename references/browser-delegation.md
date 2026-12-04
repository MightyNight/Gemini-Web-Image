# Browser Subagent Delegation Guide (`gemini-web-image`)

Always invoke the built-in `browser` subagent with **`Model="flash"`** to conserve main-model quota.
Keep the subagent **idle** after completion (zero token cost) so follow-up `改图` or subsequent `生图` turns can reuse it via `send_message(Recipient=<conversationId>, Message=...)`.

---

## Template A: Initial `生图` (`NEW_IMAGE` or `REF_IMAGE`)
Use with `invoke_subagent(TypeName="browser", Model="flash", Role="Gemini Web Image Generator", Prompt=...)`:

```text
Task: Generate an image on Gemini Web (https://gemini.google.com) and download the full-size original image.

Steps:
1. Navigate to https://gemini.google.com.
2. Check login state:
   - If redirected to accounts.google.com or not signed in, STOP immediately and reply exactly:
     Status: NEED_LOGIN
3. Start a new chat:
   - Click "New chat" if an old conversation is open.
   - If Gemini Web shows a "Tools" / "Create image" (生成图像) tool option, select/enable it so image generation is explicitly active.
   - [IF_UPLOAD]: Click the upload/attachment button and upload "<staged_filename>" (staged in uploads/).
   - Enter the prompt below into the message box and submit.
4. Wait calmly (low-frequency checks, NO rapid polling or page reloads) until the generated image finishes rendering.
5. Download the FULL-SIZE original image:
   - Hover/click the generated image to locate Gemini Web's native "Download full size" / "Download" button and click it.
   - NEVER take a screenshot as a substitute for the downloaded image file.
6. Verify the download completed and report:
   - Status: SUCCESS (or NEED_LOGIN / BLOCKED / POLICY_REFUSED / NO_IMAGE_OUTPUT)
   - DownloadedFilePath: <exact local file path of the downloaded image>
   - Notes: <brief error or refusal text if not SUCCESS>

Prompt to submit:
"""
<OPTIMIZED_PROMPT>
"""
```

---

## Template B: Follow-up `改图` (`EDIT_LAST`, Same Thread)
Use with `send_message(Recipient=<existing_browser_conversationId>, Message=...)`:

```text
Task: Edit the previously generated image in the SAME open Gemini Web chat thread (do NOT click New chat).

Steps:
1. Ensure you are still in the same Gemini Web chat thread showing the previous generated image.
   - If logged out, STOP and reply: Status: NEED_LOGIN
2. Enter the delta edit prompt below into the message box and submit.
3. Wait calmly (low-frequency checks, NO rapid polling) until the updated image finishes rendering.
4. Click Gemini Web's native "Download full size" / "Download" button on the NEWEST generated image (NEVER take a screenshot).
5. Reply with:
   - Status: SUCCESS (or NEED_LOGIN / BLOCKED / POLICY_REFUSED / NO_IMAGE_OUTPUT)
   - DownloadedFilePath: <exact local file path of the newly downloaded image>
   - Notes: <brief error or refusal text if not SUCCESS>

Edit prompt to submit:
"""
<DELTA_EDIT_PROMPT>
"""
```

---

## Template C: New Task / Rollback in Existing Idle Subagent (`[NEW_CHAT]`)
Use with `send_message(Recipient=<existing_browser_conversationId>, Message=...)` when starting a **brand-new** image (`生图`) or **rolling back** (`改图 回到 vN`) while reusing the already-open `browser` subagent:

```text
[NEW_CHAT]
Task: Start a FRESH Gemini Web chat thread (so previous image context does not leak), generate the image, and download the full-size original.

Steps:
1. Click "New chat" on https://gemini.google.com to open a clean thread.
   - If logged out, STOP and reply: Status: NEED_LOGIN
2. If Gemini Web shows a "Tools" / "Create image" (生成图像) tool option, enable it.
3. [IF_UPLOAD]: Click the upload/attachment button and upload "<staged_filename>" (staged in uploads/).
4. Enter the prompt below and submit.
5. Wait calmly (low-frequency checks) until the image renders, then click the native "Download full size" / "Download" button (NEVER screenshot).
6. Reply with:
   - Status: SUCCESS (or NEED_LOGIN / BLOCKED / POLICY_REFUSED / NO_IMAGE_OUTPUT)
   - DownloadedFilePath: <exact local file path of the downloaded image>
   - Notes: <brief error or refusal text if not SUCCESS>

Prompt to submit:
"""
<OPTIMIZED_PROMPT>
"""
```
