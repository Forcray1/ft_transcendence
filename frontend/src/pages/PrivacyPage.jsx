import { Link } from "react-router-dom";
import { LEGAL_TEXT } from "../lib/legalText";
import * as ui from "../lib/ui";

// Politique de confidentialité. Page publique : elle s'ouvre sans être connecté.
//
// Tout ce qui est écrit ici a été vérifié dans le code du projet. Il ne reste à compléter
// à la main que les valeurs "[TO FILL: ...]" ci-dessous (cherche "TO FILL" dans ce fichier).
const CONTACT_EMAIL = "martinlorenzo0802@gmail.com"; // [TO FILL: vérifier que c'est bien l'adresse de contact de l'équipe]
const LAST_UPDATED = "14/12/2026";
const SITE_DOMAIN = "transcendance.codeky.fr"; // [TO FILL: vérifier le nom de domaine public]
const HOSTING =
  "[TO FILL: qui exploite le serveur, et dans quel pays il se trouve. Le README dit : serveur de l'équipe « zekypi », un Raspberry Pi]";
const LOG_RETENTION = "[TO FILL: durée de conservation des journaux Caddy et nginx, par exemple 30 jours]";
const BACKUPS = "[TO FILL: y a-t-il des sauvegardes de la base ? Fréquence et durée de conservation]";
const END_OF_PROJECT =
  "[TO FILL: ce que deviennent les données à la fin du projet, par exemple « la base de données est supprimée le JJ/MM/AAAA »]";
const OUTSIDE_EU = "[TO FILL: confirmer qu'aucune donnée n'est transférée hors de l'Union européenne]";

export default function PrivacyPage() {
  return (
    <article className={LEGAL_TEXT}>
      <h1 className={ui.h1}>Politique de confidentialité</h1>
      <p className={ui.muted}>Dernière mise à jour : {LAST_UPDATED}</p>

      <h2>1. Qui sommes-nous</h2>
      <p>
        Ce site ({SITE_DOMAIN}) est un projet étudiant réalisé dans le cadre du cursus 42 par
        zakburak, avauclai, elsahin et mlorenzo. C'est un projet pédagogique, pas un service
        commercial. Les quatre membres de l'équipe sont responsables des données personnelles
        traitées par ce site (les « responsables de traitement »).
      </p>
      <p>
        Pour toute question sur vos données, écrivez-nous à{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>2. Données que nous collectons</h2>
      <p>Nous ne collectons que les données nécessaires au fonctionnement du site.</p>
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
              <td>Adresse e-mail</td>
              <td>À la création du compte</td>
              <td>Identifier votre compte et vous permettre de vous connecter</td>
            </tr>
            <tr>
              <td>Pseudo (3 à 30 caractères : lettres, chiffres, « _ » et « - »)</td>
              <td>À la création du compte et quand vous modifiez votre profil</td>
              <td>Montrer qui vous êtes aux autres utilisateurs</td>
            </tr>
            <tr>
              <td>Mot de passe</td>
              <td>À la création du compte</td>
              <td>
                Vous permettre de vous connecter. Nous ne stockons jamais le mot de passe lui-même,
                seulement une empreinte Argon2 à sens unique qui ne permet pas de le retrouver
              </td>
            </tr>
            <tr>
              <td>Date de création du compte</td>
              <td>Automatiquement</td>
              <td>Afficher « membre depuis » sur votre profil</td>
            </tr>
            <tr>
              <td>Biographie (280 caractères au maximum) et avatar (facultatifs)</td>
              <td>Quand vous modifiez votre profil</td>
              <td>
                Personnaliser votre profil. Une image envoyée est ré-encodée et redimensionnée en
                256 × 256 pixels : le fichier d'origine n'est pas conservé
              </td>
            </tr>
            <tr>
              <td>Journaux techniques : adresse IP, date et heure, page demandée, code de réponse, navigateur</td>
              <td>Automatiquement, à chaque requête</td>
              <td>Sécurité, prévention des abus (limitation du nombre de tentatives) et correction des erreurs</td>
            </tr>
            <tr>
              <td>Demandes d'amis et amis</td>
              <td>Quand vous envoyez, acceptez, refusez ou annulez une demande, ou retirez un ami</td>
              <td>Faire fonctionner la liste d'amis</td>
            </tr>
            <tr>
              <td>Statut en ligne et date de dernière connexion</td>
              <td>Pendant que vous êtes connecté au site et quand vous vous déconnectez</td>
              <td>
                Montrer à vos amis si vous êtes en ligne et quand vous avez été vu pour la dernière
                fois. Le statut « en ligne » n'existe que dans la mémoire du serveur ; seule l'heure
                de votre dernière déconnexion est enregistrée
              </td>
            </tr>
            <tr>
              <td>Messages (500 caractères au maximum)</td>
              <td>Quand vous envoyez un message dans le chat général, dans une room ou dans une conversation privée</td>
              <td>Remettre le message et conserver l'historique de la conversation</td>
            </tr>
            <tr>
              <td>Utilisateurs que vous bloquez</td>
              <td>Quand vous bloquez quelqu'un</td>
              <td>Empêcher ses messages et ses invitations de vous parvenir</td>
            </tr>
            <tr>
              <td>Signaux d'écriture et invitations à jouer</td>
              <td>Pendant que vous écrivez dans une conversation privée ou une room, et quand vous invitez quelqu'un</td>
              <td>
                Afficher « est en train d'écrire... » aux autres personnes (jamais enregistré), et
                vous laisser inviter quelqu'un dans votre room (l'invitation est un message,
                enregistré comme les autres)
              </td>
            </tr>
            <tr>
              <td>Parties terminées : code de la room, réglages, heure de début et de fin, vainqueur, et pour chaque joueur son classement et son nombre de mots trouvés</td>
              <td>À la fin de chaque partie</td>
              <td>Calculer vos statistiques et afficher votre historique de parties</td>
            </tr>
            <tr>
              <td>Points d'expérience (XP) et succès débloqués, avec leur date de déblocage (votre niveau est calculé à partir de vos XP)</td>
              <td>À la fin de chaque partie</td>
              <td>Afficher votre niveau et vos succès, et construire le classement des joueurs</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Nous ne collectons ni information de paiement, ni localisation précise, ni contacts, ni
        donnée sensible. Nous n'utilisons ni publicité, ni outil de mesure d'audience. Le site
        n'envoie aucun e-mail. Les polices de caractères sont servies par le site lui-même : votre
        navigateur ne contacte aucun service tiers pour afficher les pages.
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
              <td>Adresse e-mail</td>
              <td>Vous seul</td>
            </tr>
            <tr>
              <td>Mot de passe</td>
              <td>Personne, nous compris (seule une empreinte irréversible est stockée)</td>
            </tr>
            <tr>
              <td>Pseudo, biographie, « membre depuis », statistiques, historique de parties, niveau et succès</td>
              <td>
                Les autres utilisateurs connectés, sur votre page de profil. Votre pseudo et votre
                avatar apparaissent aussi quand quelqu'un cherche un utilisateur par son nom
              </td>
            </tr>
            <tr>
              <td>Classement</td>
              <td>
                Les autres utilisateurs connectés. Il montre, pour chaque joueur qui a joué au moins
                une partie : son rang, son pseudo, son avatar, ses XP, son niveau, son nombre de
                victoires et son nombre de parties jouées
              </td>
            </tr>
            <tr>
              <td>Image d'avatar</td>
              <td>
                Les autres utilisateurs connectés, sur votre page de profil. Le fichier a une longue
                adresse aléatoire : toute personne qui connaît cette adresse exacte peut l'ouvrir
              </td>
            </tr>
            <tr>
              <td>Journaux techniques</td>
              <td>Les membres de l'équipe qui gèrent le serveur</td>
            </tr>
            <tr>
              <td>Liste d'amis et demandes d'amis</td>
              <td>Vous et l'autre personne concernée par chaque demande ou amitié</td>
            </tr>
            <tr>
              <td>Statut en ligne et date de dernière connexion</td>
              <td>Vos amis uniquement</td>
            </tr>
            <tr>
              <td>Messages du chat général</td>
              <td>Tous les utilisateurs connectés, maintenant et plus tard (l'historique est conservé)</td>
            </tr>
            <tr>
              <td>Messages d'une room</td>
              <td>Les personnes présentes dans cette room (joueurs et spectateurs)</td>
            </tr>
            <tr>
              <td>Messages privés</td>
              <td>Vous et la personne à qui vous avez écrit</td>
            </tr>
            <tr>
              <td>Liste des utilisateurs que vous bloquez</td>
              <td>Vous seul. La personne bloquée apprend seulement qu'elle ne peut plus vous écrire</td>
            </tr>
            <tr>
              <td>Signaux d'écriture</td>
              <td>Les personnes de la conversation ou de la room, pendant que vous écrivez</td>
            </tr>
            <tr>
              <td>Pseudo et avatar dans une room, et rooms publiques</td>
              <td>
                Les membres de la room. Une room publique, avec le pseudo de son créateur, apparaît
                dans la liste des rooms pour tous les utilisateurs connectés
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Les profils ne peuvent être consultés que par des utilisateurs qui ont un compte et sont
        connectés. Les membres de l'équipe qui administrent la base de données ont techniquement
        accès aux données stockées, y compris aux messages privés. Ils ne les consultent pas, sauf
        pour traiter un signalement d'abus ou répondre à une obligation légale.
      </p>

      <h2>4. Pourquoi nous utilisons vos données et sur quelle base légale</h2>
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
              <td>Créer et gérer votre compte, vous laisser vous connecter et afficher votre profil</td>
              <td>Exécution du service que vous avez demandé (article 6, 1, b)</td>
            </tr>
            <tr>
              <td>Gérer vos amis, vos parties, vos statistiques, votre niveau, vos succès et le classement</td>
              <td>Exécution du service que vous avez demandé (article 6, 1, b)</td>
            </tr>
            <tr>
              <td>Vous laisser discuter avec les autres utilisateurs (messages)</td>
              <td>Exécution du service que vous avez demandé (article 6, 1, b)</td>
            </tr>
            <tr>
              <td>Vous laisser bloquer des utilisateurs et les inviter à jouer</td>
              <td>Exécution du service que vous avez demandé (article 6, 1, b)</td>
            </tr>
            <tr>
              <td>Garder le site sûr, empêcher les abus et corriger les problèmes techniques (journaux)</td>
              <td>Notre intérêt légitime à exploiter un service sûr (article 6, 1, f)</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Nous n'utilisons pas vos données pour de la publicité, du profilage commercial ou des
        décisions automatisées qui produiraient des effets juridiques ou significatifs pour vous.
      </p>

      <h2>5. Cookies</h2>
      <p>
        Le site utilise <strong>un seul cookie</strong>, nommé <code>session</code>. Il vous garde
        connecté.
      </p>
      <ul>
        <li>
          Il est strictement nécessaire au fonctionnement du site : un bandeau de consentement n'est
          donc pas requis.
        </li>
        <li>
          Il est protégé par <code>HttpOnly</code> (les scripts ne peuvent pas le lire),{" "}
          <code>Secure</code> (envoyé uniquement en HTTPS) et <code>SameSite=Lax</code>.
        </li>
        <li>Il expire au bout de 7 jours, ou quand vous vous déconnectez.</li>
      </ul>
      <p>Nous n'utilisons aucun cookie publicitaire, de mesure d'audience ou de tiers.</p>

      <h2>6. Combien de temps nous conservons vos données</h2>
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
              <td>Compte et profil (e-mail, pseudo, empreinte du mot de passe, biographie, avatar)</td>
              <td>Tant que votre compte existe</td>
            </tr>
            <tr>
              <td>Cookie de session</td>
              <td>7 jours au maximum</td>
            </tr>
            <tr>
              <td>Journaux techniques</td>
              <td>{LOG_RETENTION}</td>
            </tr>
            <tr>
              <td>Demandes d'amis et amitiés</td>
              <td>
                Une demande jusqu'à ce qu'elle soit acceptée, refusée ou annulée. Une amitié jusqu'à
                ce que vous ou l'autre personne la retiriez, ou que l'un des comptes soit supprimé
              </td>
            </tr>
            <tr>
              <td>Date de dernière connexion</td>
              <td>Tant que votre compte existe</td>
            </tr>
            <tr>
              <td>Messages</td>
              <td>
                Les messages du chat général et les messages privés sont conservés jusqu'à ce que
                l'équipe les supprime. Les messages d'une room sont supprimés quand la room se
                ferme, ou quand le serveur redémarre. Quand un compte est supprimé, ses messages
                sont conservés mais ne sont plus rattachés à lui
              </td>
            </tr>
            <tr>
              <td>Utilisateurs bloqués</td>
              <td>Jusqu'à ce que vous les débloquiez, ou que l'un des deux comptes soit supprimé</td>
            </tr>
            <tr>
              <td>Signaux d'écriture</td>
              <td>Non conservés : ils sont transmis en direct puis oubliés</td>
            </tr>
            <tr>
              <td>XP, niveau et succès</td>
              <td>
                Tant que votre compte existe : ils sont supprimés avec lui, et vous disparaissez du
                classement
              </td>
            </tr>
            <tr>
              <td>Parties et statistiques</td>
              <td>
                Conservées. Quand un compte est supprimé, ses parties restent dans l'historique
                des autres joueurs mais ne sont plus rattachées à lui
              </td>
            </tr>
            <tr>
              <td>Sauvegardes de la base de données</td>
              <td>{BACKUPS}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>À la fin de ce projet pédagogique : {END_OF_PROJECT}.</p>

      <h2>7. Avec qui nous partageons vos données</h2>
      <p>
        Nous ne vendons pas vos données et ne les partageons pas avec des annonceurs. Le site est
        hébergé comme suit : {HOSTING}. Le certificat HTTPS est délivré par Let's Encrypt, qui ne
        reçoit aucune donnée d'utilisateur. Le code du projet est hébergé sur GitHub et déployé
        automatiquement vers le serveur : ce déploiement transporte le code, pas les données des
        utilisateurs. Nous pouvons communiquer des données si une obligation légale l'exige.{" "}
        {OUTSIDE_EU}
      </p>

      <h2>8. Comment nous protégeons vos données</h2>
      <ul>
        <li>Toutes les connexions au site utilisent HTTPS.</li>
        <li>Les mots de passe sont stockés sous forme d'empreintes Argon2, jamais en clair.</li>
        <li>Le cookie de session est HttpOnly et Secure.</li>
        <li>
          Les formulaires et les fichiers envoyés sont vérifiés par le serveur, et les images
          envoyées sont ré-encodées.
        </li>
        <li>
          Le nombre de tentatives de connexion et d'inscription est limité, pour freiner les
          attaques par force brute.
        </li>
        <li>L'accès au serveur et à la base de données est limité aux membres de l'équipe qui en ont besoin.</li>
      </ul>
      <p>
        Aucun système n'est totalement sûr, mais nous prenons des mesures raisonnables pour
        protéger vos données.
      </p>

      <h2>9. Vos droits</h2>
      <p>Selon le Règlement général sur la protection des données (RGPD), vous avez le droit de :</p>
      <ul>
        <li>accéder aux données que nous détenons sur vous ;</li>
        <li>
          corriger des données inexactes (vous pouvez modifier votre pseudo, votre biographie et
          votre avatar dans les <Link to="/settings/profile">paramètres du profil</Link>) ;
        </li>
        <li>effacer vos données (le « droit à l'oubli ») ;</li>
        <li>limiter le traitement de vos données ;</li>
        <li>recevoir vos données dans un format portable ;</li>
        <li>vous opposer au traitement fondé sur notre intérêt légitime.</li>
      </ul>
      <p>
        Le site n'a pas de bouton de suppression de compte : pour exercer ces droits, y compris
        demander la suppression de votre compte, écrivez à{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> depuis l'adresse e-mail associée à
        votre compte. Nous vous répondrons dans un délai d'un mois.
      </p>
      <p>
        Quand votre compte est supprimé, nous effaçons votre compte, votre profil et votre avatar,
        vos amitiés et demandes d'amis, vos blocages et vos appartenances aux conversations.
        Vos messages et vos parties sont conservés sans votre nom : ils appartiennent à des
        conversations et à des parties qui concernent d'autres personnes.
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
        Ce site n'est pas destiné aux enfants de moins de 15 ans. Si vous pensez qu'un enfant de
        moins de 15 ans a créé un compte, contactez-nous et nous le supprimerons.
      </p>

      <h2>11. Modifications de cette politique</h2>
      <p>
        Si nous modifions cette politique, nous mettrons à jour la date en haut de cette page. Nous
        la mettrons aussi à jour quand une nouvelle fonctionnalité utilisera d'autres données. Les{" "}
        <Link to="/terms">conditions d'utilisation</Link> complètent cette politique.
      </p>

      <h2>12. Contact</h2>
      <p>
        Pour toute question sur cette politique ou sur vos données, contactez{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </article>
  );
}