# QR Studio — QR Code Generator

A responsive browser-based QR code generator built with HTML, CSS and vanilla JavaScript.

## Features
- QR types: URL, text, Wi-Fi, contact/vCard, email, phone, SMS, location, WhatsApp and UPI
- Live QR preview and design customization
- Foreground/background colors, pattern, size and error correction
- Optional center logo upload
- PNG, SVG and JPG downloads
- Copy QR image (supported browsers)
- Recent QR history stored locally in the browser
- Light/dark theme
- Responsive layout

## Run locally
1. Extract the ZIP file.
2. Open `index.html` in a modern browser, or use VS Code Live Server.
3. Internet is required to load the QRCodeStyling library and Google Fonts from their CDNs.

No backend, account, API key or database is required. QR content is generated locally in the browser. History is stored in the browser's LocalStorage.

## Deploy
### Netlify / Vercel
Deploy the project folder as a static site. Set the publish/root directory to the folder containing `index.html`. No build command is required.

### Render
Create a **Static Site**, connect your GitHub repository, set Build Command to blank and Publish Directory to `.` (or the project directory if placed in a subfolder).

## Important notes
- Test each QR code with a phone before printing or distributing it.
- UPI QR codes are payment request payloads. Verify the UPI ID, payee name and amount carefully.
- Wi-Fi QR compatibility can vary by device.
- The history stays on the current browser/device and is not synchronized.
- Dynamic QR redirects and scan analytics are not included; those require a hosted redirect service and backend.
