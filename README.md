<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Makan Apa? - Cari Makan Lah 🍜

A Progressive Web App (PWA) to find the best restaurants near you with AI recommendations!

**Live Demo:** https://makanapa-8f2e2.web.app

View your app in AI Studio: https://ai.studio/apps/drive/1r3XJYfDn-5jUnsFxVJixXqglW3P_SaxJ

## About the Project

Makan Apa? is a Progressive Web App (PWA) designed to help users discover the best restaurants nearby. With AI-powered recommendations, location-based search, and offline support, it provides a seamless experience for food lovers.

## Features

✨ **Progressive Web App** - Install as a native app on Android, iOS, and Desktop  
🗺️ **Location-Based Search** - Find restaurants near you  
🤖 **AI Recommendations** - Powered by Google Gemini  
💾 **Offline Support** - Works offline with service worker caching  
⭐ **Save Favorites** - Store your favorite restaurants in Firebase  
📱 **Mobile-First Design** - Optimized for mobile devices  

## Run Locally

**Prerequisites:** Node.js

1. Install dependencies:
   ```bash
   npm install
   ```

2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key

3. Run the app:
   ```bash
   npm run dev
   ```

## Install as PWA

### On Android (Chrome/Edge)
1. Visit https://makanapa-8f2e2.web.app
2. Tap the menu (⋮) in the browser
3. Select **"Add to Home Screen"** or **"Install app"**
4. Follow the prompts to install
5. Launch from your home screen like a native app!

### On iOS (Safari)
1. Visit https://makanapa-8f2e2.web.app
2. Tap the Share button (□↑)
3. Scroll and tap **"Add to Home Screen"**
4. Name the app and tap **"Add"**
5. Launch from your home screen!

### On Desktop (Chrome/Edge)
1. Visit https://makanapa-8f2e2.web.app
2. Look for the install icon (⊕) in the address bar
3. Click **"Install"**
4. The app will open in its own window

## Deploy to Firebase

```bash
# Build the app
npm run build

# Deploy to Firebase
firebase deploy
```

## Tech Stack

- **Frontend**: React, TypeScript, TailwindCSS
- **Backend**: Firebase Functions, Firestore
- **AI Integration**: Google Gemini API
- **PWA Features**: Service Workers, Manifest

## Folder Structure

- `components/`: Reusable UI components
- `hooks/`: Custom React hooks
- `services/`: API and backend service integrations
- `utils/`: Utility functions
- `public/`: Static assets
- `firebase/`: Firebase functions and configurations

## Contributing

Contributions are welcome! To contribute:

1. Fork the repository
2. Create a new branch (`git checkout -b feature/YourFeature`)
3. Commit your changes (`git commit -m 'Add YourFeature'`)
4. Push to the branch (`git push origin feature/YourFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License. See the LICENSE file for details.
