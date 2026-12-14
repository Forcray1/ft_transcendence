import { Link } from "react-router-dom";
import * as ui from "../lib/ui";

// Privacy Policy. This page is public: it must open without being logged in.
//
// Replace the five bracketed placeholder values below before publishing.
const CONTACT_EMAIL = "martinlorenzo0802@gmail.com";
const LAST_UPDATED = "13/12/2026";
const HOSTING = "[TO COMPLETE: where the site is hosted, for example on a server managed by the team]";
const LOG_RETENTION = "Until delete";
const END_OF_PROJECT = "No end date for now";

// Long text page: the [&_x] classes style every x element inside the article,
// so the text below stays plain HTML.
const LEGAL_TEXT = [
  "mx-auto max-w-3xl leading-relaxed",
  "[&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-lilac",
  "[&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_li]:marker:text-primary",
  "[&_a]:text-lilac [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-fg",
  "[&_code]:rounded [&_code]:bg-raised [&_code]:px-1.5 [&_code]:font-mono [&_code]:text-sm",
  "[&_table]:w-full [&_table]:border-collapse [&_table]:text-sm",
  "[&_th]:border-2 [&_th]:border-line [&_th]:bg-panel [&_th]:p-3 [&_th]:text-left [&_th]:align-top",
  "[&_td]:border-2 [&_td]:border-line [&_td]:p-3 [&_td]:text-left [&_td]:align-top",
].join(" ");

export default function PrivacyPage() {
  return (
    <article className={LEGAL_TEXT}>
      <h1 className={ui.h1}>Privacy Policy</h1>
      <p className={ui.muted}>Last updated: {LAST_UPDATED}</p>

      <h2>1. Who we are</h2>
      <p>
        This website is a student project created as part of the 42 curriculum by zakburak, avauclai,
        elsahin and mlorenzo. It is an educational project, not a commercial service. The four team
        members are responsible for the personal data processed by this website (the "data
        controller").
      </p>
      <p>
        If you have any questions about your data, you can contact us at{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>2. Data we collect</h2>
      <p>We collect only the data needed for the website to work.</p>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>When it is collected</th>
              <th>Why</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Email address</td>
              <td>When the account is created</td>
              <td>To identify your account and let you sign in</td>
            </tr>
            <tr>
              <td>Display name</td>
              <td>When the account is created and when you update your profile</td>
              <td>To show who you are to other users</td>
            </tr>
            <tr>
              <td>Password</td>
              <td>When the account is created</td>
              <td>
                To let you sign in. We never store the password itself, only a one-way Argon2 hash
                that cannot be used to recover it
              </td>
            </tr>
            <tr>
              <td>Account creation date</td>
              <td>Automatically</td>
              <td>To show "member since" on your profile</td>
            </tr>
            <tr>
              <td>Bio and avatar image (optional)</td>
              <td>When you update your profile</td>
              <td>
                To personalize your profile. An uploaded image is re-encoded and resized to
                256 × 256 pixels; the original file is not retained
              </td>
            </tr>
            <tr>
              <td>Technical logs: IP address, date and time, requested page, result</td>
              <td>Automatically, with each request</td>
              <td>For security, abuse prevention and error correction</td>
            </tr>
            <tr>
              <td>Friend requests and friends</td>
              <td>When you send, accept, decline or cancel a request, or remove a friend</td>
              <td>To operate the friends feature</td>
            </tr>
            <tr>
              <td>Online status and last-seen date</td>
              <td>While you are connected to the website and when you disconnect</td>
              <td>
                To show your friends whether you are online and when you were last seen. Your
                connection status is kept only in server memory. Your last-disconnection time is
                recorded
              </td>
            </tr>
            <tr>
              <td>Chat messages</td>
              <td>
                When you send a message in the global chat, in a game room or in a private
                conversation
              </td>
              <td>To deliver the message and keep the history of the conversation</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        We do not collect payment information, precise location, contacts or any sensitive data.
        We do not use advertising or audience-measurement trackers.
      </p>

      <h2>3. Who can see your data</h2>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Visible to</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Email address</td>
              <td>You only</td>
            </tr>
            <tr>
              <td>Password</td>
              <td>Nobody, including us (only an irreversible hash is stored)</td>
            </tr>
            <tr>
              <td>Display name, bio and "member since"</td>
              <td>Other signed-in users on your profile page. Your display name and avatar are also shown when someone searches for users by name</td>
            </tr>
            <tr>
              <td>Avatar image</td>
              <td>
                Other signed-in users on your profile page. The image file has a long random address,
                and anyone who knows that exact address can open it
              </td>
            </tr>
            <tr>
              <td>Technical logs</td>
              <td>Team members who manage the server</td>
            </tr>
            <tr>
              <td>Friends list and friend requests</td>
              <td>You and the other person involved in each request or friendship</td>
            </tr>
            <tr>
              <td>Online status and last-seen date</td>
              <td>Your friends only</td>
            </tr>
            <tr>
              <td>Messages of the global chat</td>
              <td>All signed-in users, now and later (the history is stored)</td>
            </tr>
            <tr>
              <td>Messages of a game room</td>
              <td>The people who are in that room (players and spectators)</td>
            </tr>
            <tr>
              <td>Private messages</td>
              <td>You and the person you wrote to</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>Profiles can only be viewed by users who have an account and are signed in.</p>

      <h2>4. Why we use your data and the legal basis</h2>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Purpose</th>
              <th>Legal basis (GDPR)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Create and manage your account, let you sign in and display your profile</td>
              <td>Performance of the service you requested (Article 6(1)(b))</td>
            </tr>
            <tr>
              <td>Let you talk with other users (chat messages)</td>
              <td>Performance of the service you requested (Article 6(1)(b))</td>
            </tr>
            <tr>
              <td>
                Keep the website secure, prevent abuse and fix technical problems (logs)
              </td>
              <td>Our legitimate interest in operating a safe service (Article 6(1)(f))</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        We do not use your data for advertising, marketing profiling or automated decisions that
        produce legal or similarly significant effects for you.
      </p>

      <h2>5. Cookies</h2>
      <p>
        The website uses <strong>one cookie</strong>, named <code>session</code>. It keeps you signed
        in.
      </p>
      <ul>
        <li>
          It is strictly necessary for the website to work, so a consent banner is not required.
        </li>
        <li>
          It is protected with <code>HttpOnly</code> (scripts cannot read it),{" "}
          <code>Secure</code> (sent only over HTTPS) and <code>SameSite=Lax</code>.
        </li>
        <li>It expires after 7 days or when you sign out.</li>
      </ul>
      <p>We do not use advertising, audience-measurement or third-party cookies.</p>

      <h2>6. How long we keep your data</h2>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Retention period</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Account and profile (email, display name, password hash, bio, avatar)</td>
              <td>While your account exists</td>
            </tr>
            <tr>
              <td>Session cookie</td>
              <td>Maximum 7 days</td>
            </tr>
            <tr>
              <td>Technical logs</td>
              <td>{LOG_RETENTION}</td>
            </tr>
            <tr>
              <td>Friend requests and friendships</td>
              <td>
                A request until it is accepted, declined or cancelled. A friendship until you or
                the other friend removes it, or one account is deleted
              </td>
            </tr>
            <tr>
              <td>Last-seen date</td>
              <td>While your account exists</td>
            </tr>
            <tr>
              <td>Chat messages</td>
              <td>
                Messages of the global chat and private messages are kept until the team deletes
                them. Messages of a game room are deleted when the room closes, or when the server
                restarts. When an account is deleted, its messages are kept but are no longer
                linked to it
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>At the end of this educational project: {END_OF_PROJECT}.</p>

      <h2>7. Who we share your data with</h2>
      <p>
        We do not sell your data or share it with advertisers. The website is hosted as follows:
        {" "}{HOSTING}. We may disclose data if a legal obligation requires it. Your data is not
        transferred outside the European Union.
      </p>

      <h2>8. How we protect your data</h2>
      <ul>
        <li>All connections to the website use HTTPS.</li>
        <li>Passwords are stored as Argon2 hashes, never in plain text.</li>
        <li>The session cookie is HttpOnly and Secure.</li>
        <li>Forms and file uploads are validated by the server, and uploaded images are re-encoded.</li>
        <li>Access to the server and database is limited to team members who need it.</li>
      </ul>
      <p>
        No system is completely secure, but we take reasonable measures to protect your data.
      </p>

      <h2>9. Your rights</h2>
      <p>Under the General Data Protection Regulation (GDPR), you have the right to:</p>
      <ul>
        <li>access the data we hold about you;</li>
        <li>
          correct inaccurate data (you can update your display name, bio and avatar in{" "}
          <Link to="/settings/profile">profile settings</Link>);
        </li>
        <li>erase your data (the "right to be forgotten");</li>
        <li>restrict the processing of your data;</li>
        <li>receive your data in a portable format; and</li>
        <li>object to processing based on our legitimate interest.</li>
      </ul>
      <p>
        To exercise these rights, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{" "}
        from the email address associated with your account. We will reply within one month.
      </p>
      <p>
        Messages you wrote belong to conversations with other people. When you ask us to delete
        your account, they are kept without your name, not deleted.
      </p>
      <p>
        If you believe your rights are not being respected, you can lodge a complaint with the
        French data protection authority,{" "}
        <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">
          CNIL
        </a>
        .
      </p>

      <h2>10. Children</h2>
      <p>
        This website is not intended for children under 15. If you believe a child under 15 has
        created an account, contact us and we will delete it.
      </p>

      <h2>11. Changes to this policy</h2>
      <p>
        If we change this policy, we will update the date at the top of this page. We will also
        update it when a new feature uses additional data, such as messages or game statistics.
      </p>

      <h2>12. Contact</h2>
      <p>
        For questions about this policy or your data, contact{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </article>
  );
}
