# Browser Subagent Delegation Guide (`gemini-web-image`)

Always invoke the built-in `browser` subagent with **`Model="flash"`** to conserve main-model quota.
Keep the subagent **idle** after completion (zero token cost) so follow-up `改图` or subsequent `生图` turns can reuse it via `send_message(Recipient=<conversationId>, Message=...)`.

**Important (Route C Curated Download)**:
- The `browser` subagent **MUST NOT click the download button** (clicking download inside Antigravity's webview triggers interactive permission prompts).
- Instead, stop as soon as the generated image has finished rendering cleanly on screen, report `Status: IMAGE_READY` and the `ChatUrl`, and let the user curate & click **"下载完整尺寸的图片"** if satisfied (captured automatically by `scripts/watch-download.mjs`).

---

## Template A: Initial `生图` (`NEW_IMAGE` or `REF_IMAGE`)
Use with `invoke_subagent(TypeName="browser", Model="flash", Role="Gemini Web Image Generator", Prompt=...)`:

```text
Task: Generate an image on Gemini Web (https://gemini.google.com) and stop once the image is rendered on screen (DO NOT click download).

Steps:
1. Navigate to https://gemini.google.com.
2. Check login state:
   - If redirected to accounts.google.com or not signed in, STOP immediately and reply exactly:
     Status: NEED_LOGIN
3. Start a new chat:
   - Click "New chat" if an old conversation is open.
   - If Gemini Web shows a "Tools" / "Create image" (制作图片 / 生成图像) tool option, select/enable it so image generation is explicitly active.
   - [IF_UPLOAD]: Click the upload/attachment button and upload "<staged_filename>" (staged in uploads/).
   - Enter the prompt below into the message box and submit.
4. Wait calmly (low-frequency checks, NO rapid polling or page reloads) until the generated image finishes rendering completely on screen.
5. Do NOT click any download button and do NOT take a manual substitute screenshot. Leave the tab open on the generated image and report:
   - Status: IMAGE_READY (or NEED_LOGIN / BLOCKED / POLICY_REFUSED / NO_IMAGE_OUTPUT)
   - ChatUrl: <current Gemini Web conversation URL>
   - Notes: <brief error or refusal text if not IMAGE_READY>

Prompt to submit:
"""
<OPTIMIZED_PROMPT>
"""
```

---

## Template B: Follow-up `改图` (`EDIT_LAST`, Same Thread)
Use with `send_message(Recipient=<existing_browser_conversationId>, Message=...)`:

```text
Task: Edit the previously generated image in the SAME open Gemini Web chat thread (do NOT click New chat, and DO NOT click download).

Steps:
1. Ensure you are still in the same Gemini Web chat thread showing the previous generated image.
   - If logged out, STOP and reply: Status: NEED_LOGIN
2. Enter the delta edit prompt below into the message box and submit.
3. Wait calmly (low-frequency checks, NO rapid polling) until the updated image finishes rendering completely on screen.
4. Do NOT click any download button. Leave the tab open on the newest generated image and reply with:
   - Status: IMAGE_READY (or NEED_LOGIN / BLOCKED / POLICY_REFUSED / NO_IMAGE_OUTPUT)
   - ChatUrl: <current Gemini Web conversation URL>
   - Notes: <brief error or refusal text if not IMAGE_READY>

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
Task: Start a FRESH Gemini Web chat thread (so previous image context does not leak), generate the image, and stop once it finishes rendering (DO NOT click download).

Steps:
1. Click "New chat" on https://gemini.google.com to open a clean thread.
   - If logged out, STOP and reply: Status: NEED_LOGIN
2. If Gemini Web shows a "Tools" / "Create image" (制作图片 / 生成图像) tool option, enable it.
3. [IF_UPLOAD]: Click the upload/attachment button and upload "<staged_filename>" (staged in uploads/).
4. Enter the prompt below and submit.
5. Wait calmly (low-frequency checks) until the image renders completely on screen. Do NOT click any download button.
6. Reply with:
   - Status: IMAGE_READY (or NEED_LOGIN / BLOCKED / POLICY_REFUSED / NO_IMAGE_OUTPUT)
   - ChatUrl: <current Gemini Web conversation URL>
   - Notes: <brief error or refusal text if not IMAGE_READY>

Prompt to submit:
"""
<OPTIMIZED_PROMPT>
"""
```
