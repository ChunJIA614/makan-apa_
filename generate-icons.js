// Simple script to generate icons - you can use online tools like:
// - https://realfavicongenerator.net/
// - https://www.pwabuilder.com/imageGenerator
// - https://favicon.io/

// For now, we'll create a placeholder using canvas in the browser
// Run this in your browser console after opening the app

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];

async function generateIcons() {
  const svg = `
    <svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
      <circle cx="256" cy="256" r="256" fill="#FF8C00"/>
      <ellipse cx="256" cy="320" rx="140" ry="40" fill="#FFD700"/>
      <path d="M 116 320 Q 116 380 256 400 Q 396 380 396 320" fill="#FFA500"/>
      <ellipse cx="256" cy="280" rx="130" ry="80" fill="#FFFFFF"/>
      <ellipse cx="240" cy="270" rx="40" ry="30" fill="#F5F5F5"/>
      <ellipse cx="280" cy="275" rx="35" ry="25" fill="#F5F5F5"/>
      <ellipse cx="250" cy="290" rx="30" ry="20" fill="#F5F5F5"/>
      <rect x="180" y="180" width="8" height="160" rx="4" fill="#8B4513" transform="rotate(-35 184 260)"/>
      <rect x="210" y="170" width="8" height="160" rx="4" fill="#A0522D" transform="rotate(-30 214 250)"/>
      <path d="M 200 200 Q 195 180 200 160" stroke="#FFFFFF" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.6"/>
      <path d="M 240 190 Q 235 170 240 150" stroke="#FFFFFF" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.6"/>
      <path d="M 280 195 Q 275 175 280 155" stroke="#FFFFFF" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.6"/>
      <text x="256" y="450" font-family="Arial, sans-serif" font-size="48" font-weight="bold" text-anchor="middle" fill="#FFFFFF">MAKAN</text>
    </svg>
  `;

  for (const size of sizes) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, size, size);
      canvas.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `icon-${size}x${size}.png`;
        a.click();
      });
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(svg);
    
    // Wait a bit between downloads
    await new Promise(resolve => setTimeout(resolve, 500));
  }
}

// Run: generateIcons();
console.log('Icon generator loaded. Run generateIcons() to create icons.');
