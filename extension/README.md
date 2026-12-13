# Mahiti extension: fill any government form by voice

A round **ಮಾಹಿತಿ** button appears on every web page. Press it, and Mahiti:

- asks each field aloud in Kannada, one at a time;
- fills in what you say, writing names in English letters when the form wants English (ಸಿದ್ದಮ್ಮ → Siddamma);
- reads it back so you can say ಸರಿ (next), ಬದಲಿಸಿ (redo), ಬಿಡಿ (skip), ಹಿಂದೆ (back) or ನಿಲ್ಲಿಸಿ (stop);
- skips captcha, OTP, password and file-upload fields, which stay with you;
- never presses Submit. At the end it points to the button, and you press it yourself.

Nothing is stored. Nothing leaves the browser except an anonymous "one form filled" count sent to your own local Mahiti server.

## Load it in Chrome or Edge (4 steps)

1. Open `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick this `extension/` folder.
4. Open any form, for example `http://localhost:3000/demo/ration-card-form.html` with `npm start` running, and press **ಮಾಹಿತಿ**.

Allow the microphone when Chrome asks. A typed box in the panel works as a fallback in a noisy room.

## How it works

- `lib/formkit.js` holds everything that reads and fills a form. It finds each field's label (from `<label for>`, aria, the table cell to its left, or nearby text), works out the field type (captcha, OTP, Aadhaar, date, select, radio…), matches spoken answers to options in either script, parses spoken dates, and transliterates Kannada and Hindi to English letters. It needs no network and no key. Tests: `test/formkit.test.js`.
- `content.js` draws the button and the panel inside a Shadow DOM, so the page's CSS can't break them. It speaks with the browser's voice and listens with the browser's speech recognition, and fills each field with the native value setter plus input, change and blur events, so React, Angular and JSF forms register the change.
- The demo form loads the same `content.js` straight from the server, so the demo works even without the extension installed.
