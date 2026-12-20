<div align="center">

<img src="assets/orca-logo.png" width="132" alt="Orca browser logo">

# Orca

### A calmer way to browse.

A lightweight desktop browser built around a simple idea: browsing should feel fast, considered, and a little less complicated.

[![GitHub](https://img.shields.io/badge/GitHub-as1vn%2FOrca-181717?logo=github)](https://github.com/as1vn/Orca)
[![Electron](https://img.shields.io/badge/Built%20with-Electron-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![Version](https://img.shields.io/badge/version-4.0.0-111111)](https://github.com/as1vn/Orca)

</div>

---

## 🌊 About

Orca started as a personal project. I wanted a browser that felt lightweight, looked good, and made everyday browsing more comfortable on a laptop with limited resources.

That idea grew into Orca: a minimal desktop browser with a clean workspace and a collection of small, practical tools. The goal isn't to add features just for the sake of it. It's to make the little things about browsing work better.

## 🖥️ Screenshots

### The browsing experience

![Orca browser interface showing its sidebar, shortcuts, bookmarks and tabs](assets/browser-sidebar.webp)

### Pods

Orca's new-tab experience includes customizable Pods. Here are a few views of the Pod controls:

<p align="center">
  <img src="assets/pods-smoke.webp" width="32%" alt="Pod appearance control">
  <img src="assets/pods-colors.webp" width="32%" alt="Pod selection and appearance">
  <img src="assets/pods-create.webp" width="32%" alt="Create and customize a Pod">
</p>

## ✨ Features

### Everyday browsing

- 🧭 **Minimal workspace** — a sidebar for tabs, shortcuts, bookmarks, and saved pages.
- 🎨 **Customizable Pods** — organize your new-tab workspace with personalized Pods.
- 🛡️ **Content blocking** — integrated ad and tracker blocking powered by Ghostery's Electron ad-blocking package.
- 📖 **Reader support** — tools for a more focused reading experience.
- 🔄 **Automatic updates** — update support through `electron-updater`.

### Orca Extras

Orca Extras are optional tools that can be enabled or disabled in **Settings → Extras**.

| Feature | What it does |
| --- | --- |
| 🧾 **Receipts** | Saves an encrypted record of supported form submissions. Fields identified as sensitive are excluded. |
| ✍️ **Unlose** | Helps restore longer text drafts after an unexpected reload or crash. |
| 🧵 **Trails** | Keeps a record of page-to-page navigation so you can retrace how you arrived somewhere. |
| ❄️ **Freeze Page** | Saves a web page as an MHTML file for offline reading. |
| 📥 **Download Memory** | Remembers completed downloads and their source, and can alert you when a download URL has been seen before. |
| 🔎 **Fine Print** | Surfaces hints about potentially important subscription details, renewals, trials, and pre-selected options. Always check the original terms yourself. |
| 📊 **Data Meter** | Tracks an estimate of daily data usage from response `Content-Length` information. |
| 🚦 **Daily Data Limit** | Lets you set a data threshold and receive a notification when it is crossed. |

**A note on privacy:** Extras are optional. Their local records are stored on the device; sensitive saved values use Electron's `safeStorage` encryption when available. Data-usage figures are estimates and may not include responses without a usable `Content-Length` header. Fine Print is a helpful hint, not a guarantee or a substitute for reading the original terms.

## 📦 Installation

### Download for Windows

Get the latest available build from **[Orca Releases](https://github.com/as1vn/Orca/releases)**. Download `Orca-Setup.exe`, run the installer, and follow the prompts.

### Run from source

**Requirements**
- Node.js and npm
- Windows for the packaged Windows build

1. Clone the repository:

   ```bash
   git clone https://github.com/as1vn/Orca.git
   ```

2. Enter the project folder:

   ```bash
   cd Orca
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Start Orca:

   ```bash
   npm start
   ```

## 🧰 Build

Create a Windows installer:

```bash
npm run dist
```

The installer is generated in the `dist` directory. The project is currently configured to package a Windows x64 NSIS installer.

## 🧪 Tests

Run the project's test scripts:

```bash
npm test
```

To run only the unit tests:

```bash
npm run test:unit
```

## 🛠️ Built with

- **Electron** — desktop application framework
- **JavaScript, HTML & CSS** — application and interface
- **Ghostery Adblocker** — content and advertisement blocking
- **electron-updater** — application update support
- **electron-builder** — Windows packaging

## 🗂️ Project structure

```text
Orca/
├── icons/
├── landing/
├── lib/
├── orca-v3.4.3/
├── orca-v3.6.0/
├── orca-v3.7.1/
├── orca-v3.8.1/
├── scripts/
├── test/
├── ui/
├── features.js
├── main.js
├── newtab.html
├── page-preload.js
├── preload.js
├── overlay-preload.js
└── package.json
```

## 🤝 Contributing

Found a bug or have an idea? Open an [issue](https://github.com/as1vn/Orca/issues) with a clear description. Bug reports are especially helpful when they include steps to reproduce the problem and details about your environment.

## 👨‍💻 Development

Orca is an independent project by **as1vn**. Development has been AI-assisted, including the use of Claude.

## 📄 License

No license file is currently present in the repository. Until a license is added, the project should be treated as all rights reserved.

---

<div align="center">

**Orca** · A calmer way to browse.

</div>
<img width="302" height="135" alt="pods-top-right" src="https://github.com/user-attachments/assets/9591d992-cc03-4956-bdb4-ba3cd7dc98a2" />
<img width="306" height="135" alt="pods-top-left" src="https://github.com/user-attachments/assets/076a2f84-7d95-45e5-abe4-7c4f4fd6a9da" />
<img width="198" height="196" alt="pods-smoke" src="https://github.com/user-attachments/assets/f92233a4-1ede-4cc7-9552-96123e6811f8" />
<img width="203" height="196" alt="pods-create" src="https://github.com/user-attachments/assets/f26777cd-fa00-47a2-b58a-51e1155dbd1c" />
<img width="200" height="196" alt="pods-colors" src="https://github.com/user-attachments/assets/a85ada25-0042-43cb-a2e0-81e84fbfa281" />
<img width="302" height="140" alt="pods-bottom-right" src="https://github.com/user-attachments/assets/5ca1a8cd-884b-4a7e-bd6b-deeea7a60a38" />
<img width="306" height="140" alt="pods-bottom-left" src="https://github.com/user-attachments/assets/ddbefd8a-e2b0-49fd-9700-822d473d4699" />
<img width="1254" height="1254" alt="orca-logo" src="https://github.com/user-attachments/assets/a7ba34c4-11dc-4454-a573-d4d3f631bd8f" />
<img width="541" height="563" alt="browser-sidebar" src="https://github.com/user-attachments/assets/347228e8-7dc4-439a-91dc-40bf7efef651" />
