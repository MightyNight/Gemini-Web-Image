# Prompt Engineering & Optimization Rules (`gemini-web-image`)

## 1. Silent Optimization Philosophy
- By default, **do not interrupt the user** to ask for confirmation of the optimized prompt.
- Immediately transform the user's brief request into a rich, structured image generation prompt and execute.
- **Only pause to ask 1 brief clarifying question** when:
  - The user explicitly wrote `先看提示词` / `先确认提示词`; OR
  - The prompt has **zero concrete subject** (e.g., literally just `"生图"` or `"生图 帮我画一张"` with no topic at all).

---

## 2. Text-to-Image 6-Element Formula (`生图`)
Build prompts in **clear, descriptive English** for visual quality, while **preserving any requested Chinese text verbatim inside double quotes** with placement/font cues.

Structure:
1. **Intent Prefix**: `Create an image:` (explicitly signals image generation to Gemini Web).
2. **Subject & Action**: Main subject, pose, expression, key details, clothing/materials.
3. **Environment & Composition**: Setting, camera angle (e.g., eye-level, wide-angle, macro), framing, negative space if needed.
4. **Lighting & Color Palette**: Key light, rim light, golden hour / studio softbox / neon, color harmony.
5. **Style & Medium**: Photorealistic, 3D Octane render, watercolor, flat vector, anime cel-shading, etc.
6. **Aspect Ratio & Constraints**: e.g., `aspect ratio 16:9` (or preset ratio), plus `no watermark, no extra distorted limbs`.

### Text-in-Image Protection Rule
- If the user wants specific text on the image (e.g. 标题 `"AI 智能工作流"`):
  - Keep the exact Chinese/English string verbatim: `featuring bold, clean sans-serif Chinese text "AI 智能工作流" centered in the upper third with high contrast`.
  - Never translate the user's on-image text into English.

---

## 3. Image-to-Image / Reference Image (`生图 参考 <path>`)
When a local reference image is uploaded to Gemini Web:
- Explicitly state **what to preserve** from the uploaded image vs **what to transform**:
  ```text
  Using the uploaded reference image as the visual base:
  - Preserve: <subject identity / product shape / layout composition / pose>.
  - Transform: <new background / target art style / lighting / color mood>.
  - Aspect ratio & quality: <ratio>, crisp details, no watermark.
  ```

---

## 4. Incremental Edit Formula (`改图`)
**Never rewrite a full standalone prompt when editing an existing image**—doing so causes Gemini Web to drift away from the original composition and subject.

Use an explicit **Delta Edit Prompt** in the same chat thread:
```text
Edit the previously generated image with these exact changes:
- Keep completely unchanged: <subject, pose, composition, lighting, art style, and all other elements>.
- Modify ONLY: <specific change requested by the user, e.g., change the background to a warm sunset beach / change the text to "..." / adjust color tone to cool blue>.
Generate the updated image now.
```

---

## 5. Rollback & Re-branch Formula (`改图 回到 vN`)
When rolling back to an earlier archived version `vN` (uploaded as a reference image into a **fresh** chat thread):
```text
Use the uploaded image (version vN) as the exact starting image.
- Keep everything from this uploaded image unchanged: <subject, style, framing, colors>.
- Apply ONLY this new modification: <user's new edit instruction>.
Generate the updated image now.
```

---

## 6. Policy Refusal Softening (Max 1 Auto-Retry)
If Gemini Web refuses due to overly strict safety filters or celebrity/trademark wording:
- Replace real celebrity names with generic appearance descriptors.
- Replace trademarked brand names with generic visual style descriptions.
- Rephrase sensitive action words into neutral artistic/cinematic terms.
- Retry **at most once** automatically; if still refused, report clearly to the user.
