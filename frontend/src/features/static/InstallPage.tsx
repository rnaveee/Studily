import { CheckCircle2, Download, MonitorDown, Share, Smartphone } from "lucide-react";
import { Page, Section } from "./shell";
import { useInstallPrompt } from "../../lib/pwa";
import IosInstallGuide from "./IosInstallGuide";

export default function InstallPage() {
  const { prompt: installPrompt, installed } = useInstallPrompt();

  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
  }

  return (
    <Page
      title="Install"
      intro="Studily works as an app. Add it to your home screen and it opens full-screen, just like a native app."
    >
      {installed && (
        <Section>
          <p className="flex items-center gap-2 font-medium text-green">
            <CheckCircle2 size={16} />
            You're already using Studily as an installed app. Nice.
          </p>
        </Section>
      )}

      {!installed && installPrompt && (
        <Section title="Install now">
          <p>Your browser supports one-click install:</p>
          <button onClick={install} className="btn btn-primary">
            <Download size={13} />
            Install Studily
          </button>
        </Section>
      )}

      <Section title="iPhone & iPad (Safari)">
        <p>
          Open Studily in <span className="font-medium text-fg">Safari</span>, then follow these steps.
        </p>
        <IosInstallGuide className="pt-1" />
        <p className="text-[12px] text-fg-3">
          On older versions of iOS, the Share button{" "}
          <Share size={12} className="inline align-[-2px]" /> sits right in the bottom toolbar, so
          skip the ··· step.
        </p>
      </Section>

      <Section title="Android (Chrome)">
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Open Studily in <span className="font-medium text-fg">Chrome</span>.</li>
          <li>
            Tap the <span className="font-medium text-fg">⋮ menu</span> in the top-right corner.
            <Smartphone size={13} className="ml-1 inline align-[-2px]" />
          </li>
          <li>Tap <span className="font-medium text-fg">Add to Home screen</span> (or <span className="font-medium text-fg">Install app</span>).</li>
          <li>Confirm, and Studily is added to your home screen and app drawer.</li>
        </ol>
      </Section>

      <Section title="Desktop (Chrome & Edge)">
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>
            Look for the <span className="font-medium text-fg">install icon</span>{" "}
            <MonitorDown size={13} className="inline align-[-2px]" /> on the right side of the
            address bar.
          </li>
          <li>Click it and choose <span className="font-medium text-fg">Install</span>.</li>
          <li>Studily opens in its own window and appears with your other apps.</li>
        </ol>
      </Section>
    </Page>
  );
}
