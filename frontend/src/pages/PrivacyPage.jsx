import { Link } from "react-router-dom";

// Privacy Policy. This page is public: it must open without being logged in.
//
// Replace the five bracketed placeholder values below before publishing.
const CONTACT_EMAIL = "[TO FILL: contact email]";
const LAST_UPDATED = "[TO FILL: date]";
const HOSTING = "[TO FILL: where the website is hosted, for example on a server operated by the team]";
const LOG_RETENTION = "[TO FILL: for example 30 days]";
const END_OF_PROJECT = "[TO FILL: for example all data is deleted and the website is shut down]";

export default function PrivacyPage() {
  return (
    <article className="legal">
      <h1>Privacy Policy</h1>
      <p className="muted">Last updated: {LAST_UPDATED}</p>

      <h2>1. Who we are</h2>
      <p>
        This website is a student project created as part of the 42 curriculum by zakburak,
        avauclai, elsahin and mlorenzo. It is an educational project, not a commercial service.
        The four team members are responsible for the personal data processed on this website
        (the "data controller").
      </p>
      <p>
        You can contact us about anything related to your data at{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>2. What data we collect</h2>
      <p>We only collect what the website needs to work.</p>
      <div className="table-scroll">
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
              <td>When you create an account</td>
              <td>To identify your account and let you log in</td>
            </tr>
            <tr>
              <td>Display name</td>
              <td>When you create an account, and when you edit your profile</td>
              <td>To show who you are to other users</td>
            </tr>
            <tr>
              <td>Password</td>
              <td>When you create an account</td>
              <td>
                To let you log in. We never store the password itself: only a one-way hash
                (Argon2) from which it cannot be recovered
              </td>
            </tr>
            <tr>
              <td>Account creation date</td>
              <td>Automatically</td>
              <td>To display "member since" on your profile</td>
            </tr>
            <tr>
              <td>Bio and avatar image (optional)</td>
              <td>When you edit your profile</td>
              <td>
                To personalise your profile. An uploaded image is re-encoded and resized to
                256 × 256 pixels, and the original file is not kept
              </td>
            </tr>
            <tr>
              <td>Technical logs: IP address, date and time, requested page, result</td>
              <td>Automatically, on every request</td>
              <td>For security, abuse prevention and fixing errors</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        We do not collect payment information, your precise location, your contacts, or any
        sensitive category of data. We do not use advertising or analytics trackers.
      </p>

      <h2>3. Who can see your data</h2>
      <div className="table-scroll">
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
              <td>Only you</td>
            </tr>
            <tr>
              <td>Password</td>
              <td>Nobody, including us (only an irreversible hash is stored)</td>
            </tr>
            <tr>
              <td>Display name, bio, "member since"</td>
              <td>Other logged-in users, on your profile page</td>
            </tr>
            <tr>
              <td>Avatar image</td>
              <td>
                Other logged-in users, on your profile page. The image file itself has a long
                random address, and anyone who knows that exact address can open it
              </td>
            </tr>
            <tr>
              <td>Technical logs</td>
              <td>The team members who run the server</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>Profiles can only be browsed by users who have an account and are logged in.</p>

      <h2>4. Why we use your data, and on what legal basis</h2>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Purpose</th>
              <th>Legal basis (GDPR)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Creating and managing your account, letting you log in, and showing your profile</td>
              <td>Performance of the service you asked for (Article 6(1)(b))</td>
            </tr>
            <tr>
              <td>
                Keeping the website secure, preventing abuse and fixing technical problems
                (logs)
              </td>
              <td>Our legitimate interest in running a safe service (Article 6(1)(f))</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        We do not use your data for advertising, profiling for marketing, or automated
        decisions that have legal effects on you.
      </p>

      <h2>5. Cookies</h2>
      <p>
        The website uses <strong>one cookie</strong>, named <code>session</code>. It keeps you
        logged in.
      </p>
      <ul>
        <li>
          It is strictly necessary for the website to work, so it does not require a consent
          banner.
        </li>
        <li>
          It is protected: <code>HttpOnly</code> (scripts cannot read it), <code>Secure</code>{" "}
          (sent only over HTTPS) and <code>SameSite=Lax</code>.
        </li>
        <li>It expires after 7 days, or when you log out.</li>
      </ul>
      <p>We do not use advertising, analytics or third-party cookies.</p>

      <h2>6. How long we keep your data</h2>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Retention</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Account and profile (email, display name, password hash, bio, avatar)</td>
              <td>As long as your account exists</td>
            </tr>
            <tr>
              <td>Session cookie</td>
              <td>7 days at most</td>
            </tr>
            <tr>
              <td>Technical logs</td>
              <td>{LOG_RETENTION}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>When this educational project ends: {END_OF_PROJECT}.</p>

      <h2>7. Who we share your data with</h2>
      <p>
        We do not sell your data and we do not share it with advertisers. The website is hosted
        as follows: {HOSTING}. We may disclose data if a legal obligation requires it. Your
        data is not transferred outside the European Union.
      </p>

      <h2>8. How we protect your data</h2>
      <ul>
        <li>All connections to the website use HTTPS.</li>
        <li>Passwords are stored as Argon2 hashes, never in clear text.</li>
        <li>The session cookie is HttpOnly and Secure.</li>
        <li>Forms and uploads are validated on the server, and uploaded images are re-encoded.</li>
        <li>Access to the server and the database is limited to the team members who need it.</li>
      </ul>
      <p>No system is perfectly secure, but we take reasonable measures to protect your data.</p>

      <h2>9. Your rights</h2>
      <p>Under the General Data Protection Regulation (GDPR), you have the right to:</p>
      <ul>
        <li>access the data we hold about you,</li>
        <li>
          rectify inaccurate data (you can edit your display name, bio and avatar yourself in
          your <Link to="/settings/profile">profile settings</Link>),
        </li>
        <li>erase your data (the "right to be forgotten"),</li>
        <li>restrict the processing of your data,</li>
        <li>receive your data in a portable format,</li>
        <li>object to the processing based on our legitimate interest.</li>
      </ul>
      <p>
        To use these rights, write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{" "}
        from the email address of your account. We will answer within one month.
      </p>
      <p>
        If you believe your rights are not respected, you can lodge a complaint with the French
        data protection authority, the{" "}
        <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">
          CNIL
        </a>
        .
      </p>

      <h2>10. Children</h2>
      <p>
        This website is not intended for children under 15 years old. If you believe a child
        under 15 has created an account, contact us and we will delete it.
      </p>

      <h2>11. Changes to this policy</h2>
      <p>
        If we change this policy, we update the date at the top of this page. We will also update
        it whenever we add features that use other data, such as friends, messages or game
        statistics.
      </p>

      <h2>12. Contact</h2>
      <p>
        For any question about this policy or your data:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </article>
  );
}