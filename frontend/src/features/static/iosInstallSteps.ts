// Steps for installing Studily on an iPhone as a web app, one short clip each.
// Clips are cut from a screen recording of Safari on iOS 26, where Share sits
// behind the ··· button next to the address bar. Each clip is H.264, 590x1194,
// 30 fps, silent, so it can play muted, inline and looped on iOS Safari.
// The status bar is cropped off, the share sheet's contacts are blurred and the
// Messages badge is hidden. Step 5 cuts from the icon tap straight to the app,
// skipping the launch zoom (which shows the status bar) and the black splash.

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
    body: "In Safari, tap ··· next to the address bar at the bottom, then tap Share.",
  },
  {
    video: "/install/ios/step-2.mp4",
    poster: "/install/ios/step-2.jpg",
    title: "Tap View More",
    body: "Tap View More (the down arrow) to see every option.",
  },
  {
    video: "/install/ios/step-3.mp4",
    poster: "/install/ios/step-3.jpg",
    title: "Tap Add to Home Screen",
    body: "Scroll down and tap Add to Home Screen.",
  },
  {
    video: "/install/ios/step-4.mp4",
    poster: "/install/ios/step-4.jpg",
    title: "Tap Add",
    body: "Keep Open as Web App on, then tap Add in the top-right corner.",
  },
  {
    video: "/install/ios/step-5.mp4",
    poster: "/install/ios/step-5.jpg",
    title: "Open Studily from your home screen",
    body: "Tap the Studily icon. It opens full screen, just like any other app.",
  },
];
