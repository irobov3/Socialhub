# SocialHub — Multi-Platform Social Media Manager

## Install & Run

```bash
npm install
npm start
```

## Build Distributable

```bash
npm run build
```
Outputs to `dist/` — creates .exe (Windows), .dmg (Mac), .AppImage (Linux)

## Features
- Manage 100+ accounts per platform (Instagram, Facebook, Twitter/X)
- Publish to all accounts in one click
- Schedule posts
- Report abusive profiles / fake news — with one-click redirect to platform's official report form
- SQLite local database — all credentials stored on your machine only
- Per-account API key storage

## API Credentials Setup
See the "API Setup Guide" section inside the app.

## Database Location
- Windows: %APPDATA%/SocialHub/socialhub.db
- Mac: ~/Library/Application Support/SocialHub/socialhub.db
- Linux: ~/.config/SocialHub/socialhub.db
