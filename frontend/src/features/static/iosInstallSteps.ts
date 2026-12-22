// Steps for installing Studily on an iPhone as a web app, one short clip each.
// Clips are cut from a screen recording of Safari on iOS 26, where Share sits
// behind the ··· button next to the address bar. Each clip is H.264, 590x1194,
// 30 fps, silent, so it can play muted, inline and looped on iOS Safari.
// The status bar is cropped off and the share sheet's contacts are blurred.

export interface IosInstallStep {
  video: string;
  poster: string;
  title: string;
  body: string;
}

export const IOS_INSTALL_STEPS: readonly IosInstallStep[] = [
  {
    video: "/install/ios/step-1.mp4",
    poster: "/install/ios/step-1.jpg",
    title: "Tap ··· and then Share",
    body: "Open Studily in Safari. Tap the ··· button next to the address bar at the bottom of the screen, then tap Share.",
  },
  {
    video: "/install/ios/step-2.mp4",
    poster: "/install/ios/step-2.jpg",
    title: "Tap View More",
    body: "The share sheet opens. Tap View More (the down arrow) to see every option.",
  },
  {
    video: "/install/ios/step-3.mp4",
    poster: "/install/ios/step-3.jpg",
    title: "Tap Add to Home Screen",
    body: "Scroll down the list and tap Add to Home Screen.",
  },
  {
    video: "/install/ios/step-4.mp4",
    poster: "/install/ios/step-4.jpg",
    title: "Tap Add",
    body: "Leave Open as Web App switched on, then tap Add in the top-right corner.",
  },
  {
    video: "/install/ios/step-5.mp4",
    poster: "/install/ios/step-5.jpg",
    title: "Open Studily from your home screen",
    body: "Studily is now on your home screen. Tap its icon and it opens full-screen, just like any other app.",
  },
];
