import { Link } from "react-router-dom";
import { Page, Section } from "./shell";

export default function PrivacyPage() {
  return (
    <Page title="Privacy Policy" intro="Last updated December 17, 2026">
      <Section title="What we collect">
        <p>Studily stores the information you give it so the app can work:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li><span className="font-medium text-fg">Account info</span>: name, email, username, and password (stored only as a secure hash).</li>
          <li><span className="font-medium text-fg">Profile info</span>: school, year, major, bio, and profile picture, if you choose to add them.</li>
          <li><span className="font-medium text-fg">Academic data</span>: your semesters, courses, class schedule, assignments, exams, and notes.</li>
          <li><span className="font-medium text-fg">Social data</span>: friend requests and friendships within the app, the study sessions you post, and your likes and comments.</li>
        </ul>
      </Section>

      <Section title="How it's used">
        <p>
          Your data is used <span className="font-medium text-fg">only to make Studily function</span>:
          showing your schedule, generating deadline reminders, and letting schoolmates find you if
          you list your school. It is <span className="font-medium text-fg">never sold or distributed
          to other services</span> for advertising or any other purpose.
        </p>
        <p>
          Parts of your profile (name, username, school, year, major, bio, and profile picture) are
          visible to other Studily users, for example on the schoolmates page. Your email, courses,
          notes, and assignments are private to you.
        </p>
        <p>
          Your friends can also see when you're online or studying, and your past study sessions on your
          profile: when each one started, its type, and how long you studied. You can turn these off in
          Settings.
        </p>
      </Section>

      <Section title="Where it lives">
        <p>
          Data is stored in Studily's own database on our hosting provider. We use an error-tracking
          service (Sentry) to catch crashes and bugs; it is configured not to receive personal
          information. No analytics or advertising trackers are used.
        </p>
      </Section>

      <Section title="Camera and recordings">
        <p>
          Recording a study session is optional, and the camera only turns on after you choose it. While it
          is on, you see a recording indicator with a stop button. Studily takes still pictures while you
          study. <span className="font-medium text-fg">It never records sound.</span>
        </p>
        <p>
          The pictures, the timelapse made from them and any photo you add are kept in your browser on your
          own device. They are <span className="font-medium text-fg">not sent to Studily</span> unless you
          post them to Social. When you post, only the finished timelapse, its cover picture and your photo are
          sent, never the still pictures. If you share or download them, you decide where they go. Leftover pictures are deleted
          from your device when you finish with the recording, when you sign out, or the next time you open
          Studily after 7 days.
        </p>
      </Section>

      <Section title="Posts on Social">
        <p>
          When you post a study session, Studily stores the clip and its cover picture, the photo if you added
          one, when the session started and how long you studied. Location data is removed from photos before
          they're saved. Files are kept in private cloud storage.
        </p>
        <p>
          Posts are <span className="font-medium text-fg">for your current friends only</span> unless you make
          one public or share a link to it. If you stop being friends with someone, they can't see your
          friends only posts anymore. If someone reports a post or a comment, the Studily team can look at it.
        </p>
        <p>
          You pick who can see each post when you post it, and you can change it later. A{" "}
          <span className="font-medium text-fg">public post</span> can be seen, liked and commented on by every
          signed-in Studily user with a verified email, and it shows on your profile for them. Making a post
          public also makes the comments already on it visible to them. If you change it back to friends only,
          other people lose access right away.
        </p>
        <p>
          When you tap Share on your own post, Studily creates a link. Anyone who has that link, with or without
          an account, can see the post's clip, photo, date and study time, along with your name, username and
          profile picture. They can't see likes or comments. You can turn the link off, and deleting the post
          turns it off too. Copies that people already saved stay with them.
        </p>
        <p>
          Everyone who can see a post can see its comments, who wrote them, and how many likes it has. You can
          delete your own comments and any comment on your posts. The person who posted is told who liked it or
          commented.
        </p>
        <p>
          You can delete a post anytime. It disappears right away, and its files, likes and comments are
          deleted within a few minutes. Deleting your account deletes all your posts, likes and comments too.
          If a post has been reported, it's kept out of sight until we've reviewed the report, and then it's
          deleted.
        </p>
      </Section>

      <Section title="Feedback surveys">
        <p>
          If you answer a Studily survey, your answers are tied to your account, are used only to
          improve Studily, and are deleted when you delete your account. If you say we can email you
          a follow-up question, we may use your email for that.
        </p>
      </Section>

      <Section title="Future AI features">
        <p>
          In the future, Studily plans to add AI-powered study assistance. If you upload documents
          for it (assignments, lecture notes, and similar), those documents will be processed with
          an AI model to offer you help, for example answering questions about your own material.
          This will only apply to documents you explicitly provide to that feature, and this policy
          will be updated before it launches.
        </p>
      </Section>

      <Section title="Your agreement">
        <p>
          By signing up for Studily, you agree to this Privacy Policy and the{" "}
          <Link to="/terms" className="text-accent transition-colors hover:text-accent-2">
            Terms of Service
          </Link>
          . You can permanently delete your account and all of its data anytime from the Settings
          page. If you report someone, or your account is reported, we keep the report and a copy of the
          reported content so we can review it, even after an account is deleted. If an account is banned,
          we also keep a one-way hash of its email address so it can't be used to sign up again. For any
          privacy questions, email{" "}
          <a href="mailto:ryannave97@gmail.com" className="text-accent transition-colors hover:text-accent-2">
            ryannave97@gmail.com
          </a>
          .
        </p>
      </Section>
    </Page>
  );
}
