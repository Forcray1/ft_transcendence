import { Link } from "react-router-dom";
import * as ui from "../lib/ui";

// Privacy Policy. This page is public: it must open without being logged in.
//
// Replace the five bracketed placeholder values below before publishing.
const CONTACT_EMAIL = "[À COMPLÉTER : email de contact]";
const LAST_UPDATED = "[À COMPLÉTER : date]";
const HOSTING = "[À COMPLÉTER : où le site est hébergé, par exemple sur un serveur géré par l'équipe]";
const LOG_RETENTION = "[À COMPLÉTER : par exemple 30 jours]";
const END_OF_PROJECT = "[À COMPLÉTER : par exemple toutes les données sont supprimées et le site est fermé]";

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
      <h1 className={ui.h1}>Politique de confidentialité</h1>
      <p className={ui.muted}>Dernière mise à jour : {LAST_UPDATED}</p>

      <h2>1. Qui sommes-nous</h2>
      <p>
        Ce site est un projet étudiant réalisé dans le cadre du cursus 42 par zakburak, avauclai,
        elsahin et mlorenzo. C'est un projet pédagogique, pas un service commercial. Les quatre
        membres de l'équipe sont responsables des données personnelles traitées sur ce site (le
        « responsable du traitement »).
      </p>
      <p>
        Pour toute question sur vos données, vous pouvez nous écrire à{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>2. Les données que nous collectons</h2>
      <p>Nous ne collectons que ce dont le site a besoin pour fonctionner.</p>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Donnée</th>
              <th>Quand elle est collectée</th>
              <th>Pourquoi</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Adresse email</td>
              <td>À la création du compte</td>
              <td>Pour identifier votre compte et vous permettre de vous connecter</td>
            </tr>
            <tr>
              <td>Pseudo</td>
              <td>À la création du compte, et quand vous modifiez votre profil</td>
              <td>Pour montrer qui vous êtes aux autres utilisateurs</td>
            </tr>
            <tr>
              <td>Mot de passe</td>
              <td>À la création du compte</td>
              <td>
                Pour vous permettre de vous connecter. Nous ne stockons jamais le mot de passe
                lui-même, seulement une empreinte à sens unique (Argon2) qui ne permet pas de le
                retrouver
              </td>
            </tr>
            <tr>
              <td>Date de création du compte</td>
              <td>Automatiquement</td>
              <td>Pour afficher « membre depuis » sur votre profil</td>
            </tr>
            <tr>
              <td>Bio et image d'avatar (facultatives)</td>
              <td>Quand vous modifiez votre profil</td>
              <td>
                Pour personnaliser votre profil. Une image envoyée est réencodée et redimensionnée
                en 256 × 256 pixels, et le fichier d'origine n'est pas conservé
              </td>
            </tr>
            <tr>
              <td>Journaux techniques : adresse IP, date et heure, page demandée, résultat</td>
              <td>Automatiquement, à chaque requête</td>
              <td>Pour la sécurité, la prévention des abus et la correction des erreurs</td>
            </tr>
            <tr>
              <td>Demandes d'amis et amis</td>
              <td>Quand vous envoyez, acceptez, refusez ou annulez une demande, ou retirez un ami</td>
              <td>Pour le fonctionnement de la fonctionnalité amis</td>
            </tr>
            <tr>
              <td>Statut en ligne et date de dernière connexion</td>
              <td>Pendant que vous êtes connecté au site, et quand vous vous déconnectez</td>
              <td>
                Pour indiquer à vos amis si vous êtes en ligne, et quand vous avez été vu pour la
                dernière fois. Votre statut de connexion est conservé uniquement en mémoire sur le
                serveur. La date de votre dernière déconnexion est enregistrée
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Nous ne collectons ni informations de paiement, ni localisation précise, ni contacts, ni
        aucune donnée sensible. Nous n'utilisons aucun traceur publicitaire ou de mesure
        d'audience.
      </p>

      <h2>3. Qui peut voir vos données</h2>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Donnée</th>
              <th>Visible par</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Adresse email</td>
              <td>Vous uniquement</td>
            </tr>
            <tr>
              <td>Mot de passe</td>
              <td>Personne, nous compris (seule une empreinte irréversible est stockée)</td>
            </tr>
            <tr>
              <td>Pseudo, bio, « membre depuis »</td>
              <td>Les autres utilisateurs connectés, sur votre page de profil. Votre pseudo et votre avatar apparaissent également quand quelqu'un recherche des utilisateurs par nom</td>
            </tr>
            <tr>
              <td>Image d'avatar</td>
              <td>
                Les autres utilisateurs connectés, sur votre page de profil. Le fichier image a une
                longue adresse aléatoire, et toute personne qui connaît cette adresse exacte peut
                l'ouvrir
              </td>
            </tr>
            <tr>
              <td>Journaux techniques</td>
              <td>Les membres de l'équipe qui gèrent le serveur</td>
            </tr>
            <tr>
              <td>Liste d'amis et demandes d'amis</td>
              <td>Vous, et l'autre personne concernée par chaque demande ou amitié</td>
            </tr>
            <tr>
              <td>Statut en ligne et date de dernière connexion</td>
              <td>Vos amis uniquement</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>Les profils ne sont consultables que par les utilisateurs qui ont un compte et sont connectés.</p>

      <h2>4. Pourquoi nous utilisons vos données, et sur quelle base légale</h2>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Finalité</th>
              <th>Base légale (RGPD)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Créer et gérer votre compte, vous permettre de vous connecter et afficher votre profil</td>
              <td>Exécution du service que vous avez demandé (article 6, paragraphe 1, point b)</td>
            </tr>
            <tr>
              <td>
                Assurer la sécurité du site, prévenir les abus et corriger les problèmes techniques
                (journaux)
              </td>
              <td>Notre intérêt légitime à faire fonctionner un service sûr (article 6, paragraphe 1, point f)</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Nous n'utilisons pas vos données pour de la publicité, du profilage marketing ou des
        décisions automatisées produisant des effets juridiques à votre égard.
      </p>

      <h2>5. Cookies</h2>
      <p>
        Le site utilise <strong>un seul cookie</strong>, nommé <code>session</code>. Il vous garde
        connecté.
      </p>
      <ul>
        <li>
          Il est strictement nécessaire au fonctionnement du site, il ne nécessite donc pas de
          bandeau de consentement.
        </li>
        <li>
          Il est protégé : <code>HttpOnly</code> (les scripts ne peuvent pas le lire),{" "}
          <code>Secure</code> (envoyé uniquement en HTTPS) et <code>SameSite=Lax</code>.
        </li>
        <li>Il expire après 7 jours, ou quand vous vous déconnectez.</li>
      </ul>
      <p>Nous n'utilisons aucun cookie publicitaire, de mesure d'audience ou tiers.</p>

      <h2>6. Combien de temps nous gardons vos données</h2>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Donnée</th>
              <th>Durée de conservation</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Compte et profil (email, pseudo, empreinte du mot de passe, bio, avatar)</td>
              <td>Tant que votre compte existe</td>
            </tr>
            <tr>
              <td>Cookie de session</td>
              <td>7 jours maximum</td>
            </tr>
            <tr>
              <td>Journaux techniques</td>
              <td>{LOG_RETENTION}</td>
            </tr>
            <tr>
              <td>Demandes d'amis et amitiés</td>
              <td>
                Une demande jusqu'à ce qu'elle soit acceptée, refusée ou annulée. Une amitié
                jusqu'à ce que vous ou votre ami la supprimiez, ou qu'un compte soit supprimé
              </td>
            </tr>
            <tr>
              <td>Date de dernière connexion</td>
              <td>Tant que votre compte existe</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>À la fin de ce projet pédagogique : {END_OF_PROJECT}.</p>

      <h2>7. Avec qui nous partageons vos données</h2>
      <p>
        Nous ne vendons pas vos données et ne les partageons pas avec des annonceurs. Le site est
        hébergé ainsi : {HOSTING}. Nous pouvons communiquer des données si une obligation légale
        l'exige. Vos données ne sont pas transférées hors de l'Union européenne.
      </p>

      <h2>8. Comment nous protégeons vos données</h2>
      <ul>
        <li>Toutes les connexions au site passent par HTTPS.</li>
        <li>Les mots de passe sont stockés sous forme d'empreintes Argon2, jamais en clair.</li>
        <li>Le cookie de session est HttpOnly et Secure.</li>
        <li>Les formulaires et les envois de fichiers sont vérifiés par le serveur, et les images envoyées sont réencodées.</li>
        <li>L'accès au serveur et à la base de données est limité aux membres de l'équipe qui en ont besoin.</li>
      </ul>
      <p>
        Aucun système n'est parfaitement sûr, mais nous prenons des mesures raisonnables pour
        protéger vos données.
      </p>

      <h2>9. Vos droits</h2>
      <p>Selon le Règlement général sur la protection des données (RGPD), vous avez le droit de :</p>
      <ul>
        <li>accéder aux données que nous détenons sur vous,</li>
        <li>
          rectifier des données inexactes (vous pouvez modifier vous-même votre pseudo, votre bio
          et votre avatar dans les <Link to="/settings/profile">paramètres de votre profil</Link>),
        </li>
        <li>effacer vos données (le « droit à l'oubli »),</li>
        <li>limiter le traitement de vos données,</li>
        <li>recevoir vos données dans un format portable,</li>
        <li>vous opposer au traitement fondé sur notre intérêt légitime.</li>
      </ul>
      <p>
        Pour exercer ces droits, écrivez à <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{" "}
        depuis l'adresse email de votre compte. Nous vous répondrons sous un mois.
      </p>
      <p>
        Si vous estimez que vos droits ne sont pas respectés, vous pouvez déposer une réclamation
        auprès de l'autorité française de protection des données, la{" "}
        <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">
          CNIL
        </a>
        .
      </p>

      <h2>10. Enfants</h2>
      <p>
        Ce site ne s'adresse pas aux enfants de moins de 15 ans. Si vous pensez qu'un enfant de
        moins de 15 ans a créé un compte, contactez-nous et nous le supprimerons.
      </p>

      <h2>11. Modifications de cette politique</h2>
      <p>
        Si nous modifions cette politique, nous mettons à jour la date en haut de cette page. Nous
        la mettrons aussi à jour à chaque nouvelle fonctionnalité qui utilise d'autres données,
        comme les messages ou les statistiques de jeu.
      </p>

      <h2>12. Contact</h2>
      <p>
        Pour toute question sur cette politique ou sur vos données :{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </article>
  );
}
