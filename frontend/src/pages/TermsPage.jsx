import { Link } from "react-router-dom";
import { LEGAL_TEXT } from "../lib/legalText";
import * as ui from "../lib/ui";

// Conditions d'utilisation. Page publique : elle s'ouvre sans être connecté.
//
// Tout ce qui est écrit ici est vérifié dans le code du projet. Il ne reste à compléter à la
// main que les valeurs "[TO FILL: ...]" ci-dessous (cherche "TO FILL" dans ce fichier).
const CONTACT_EMAIL = "martinlorenzo0802@gmail.com"; // [TO FILL: vérifier que c'est bien l'adresse de contact de l'équipe]
const LAST_UPDATED = "14/12/2026";
const SITE_NAME = "[TO FILL: nom du projet / du jeu]";
const SITE_DOMAIN = "transcendance.codeky.fr"; // [TO FILL: vérifier le nom de domaine public]
const END_OF_SERVICE =
  "[TO FILL: jusqu'à quand le service reste en ligne, par exemple « jusqu'à la fin de l'évaluation du projet »]";
const CODE_LICENSE = "[TO FILL: licence du code source, ou « tous droits réservés »]";
const REPORT_ABUSE =
  "[TO FILL: comment signaler un abus : une adresse e-mail dédiée, ou le même contact que ci-dessus]";
const COURTS = "[TO FILL: tribunaux compétents, par exemple ceux du lieu de résidence de l'utilisateur]";

export default function TermsPage() {
  return (
    <article className={LEGAL_TEXT}>
      <h1 className={ui.h1}>Conditions d'utilisation</h1>
      <p className={ui.muted}>Dernière mise à jour : {LAST_UPDATED}</p>

      <h2>1. Qui nous sommes et à quoi sert ce site</h2>
      <p>
        {SITE_NAME} ({SITE_DOMAIN}) est un jeu de mots multijoueur en ligne, avec des amis, un chat
        et des statistiques. C'est un projet étudiant réalisé dans le cadre du cursus 42 par
        zakburak, avauclai, elsahin et mlorenzo. C'est un projet pédagogique : il est gratuit et
        n'a aucun but commercial.
      </p>

      <h2>2. Acceptation des conditions</h2>
      <p>
        En créant un compte ou en utilisant le site, vous acceptez ces conditions et notre{" "}
        <Link to="/privacy">politique de confidentialité</Link>. Si vous ne les acceptez pas,
        n'utilisez pas le site. Nous pouvons modifier ces conditions : la date en haut de cette page
        indique la dernière version, et continuer à utiliser le site après une modification vaut
        acceptation de la nouvelle version.
      </p>

      <h2>3. Votre compte</h2>
      <ul>
        <li>Vous devez avoir au moins 15 ans pour créer un compte.</li>
        <li>
          Vous donnez une adresse e-mail valide, que vous utilisez réellement, et un mot de passe
          de 8 à 128 caractères. Gardez-le secret : vous êtes responsable de ce qui est fait avec
          votre compte.
        </li>
        <li>
          Votre pseudo fait 3 à 30 caractères (lettres, chiffres, « _ » et « - »). Il est unique,
          sans distinction entre majuscules et minuscules : « Alice » et « alice » sont le même
          pseudo.
        </li>
        <li>N'usurpez pas l'identité d'une autre personne, d'un membre de l'équipe ou d'une marque.</li>
        <li>Une personne ne doit pas créer de comptes multiples pour contourner une sanction.</li>
      </ul>
      <p>
        Si vous pensez que votre compte a été utilisé par quelqu'un d'autre, changez de mot de
        passe et prévenez-nous à <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>4. Utilisation du site</h2>
      <p>Vous pouvez créer et rejoindre des rooms, jouer, avoir des amis, discuter et bloquer des utilisateurs. En retour, vous vous engagez à ne pas :</p>
      <ul>
        <li>harceler, menacer, insulter ou discriminer d'autres personnes ;</li>
        <li>publier un contenu illégal, haineux, violent, sexuel ou qui porte atteinte à un tiers ;</li>
        <li>envoyer du spam, de la publicité ou des messages répétés qui gênent les autres ;</li>
        <li>publier des informations personnelles d'une autre personne sans son accord ;</li>
        <li>tricher en jouant, par exemple avec un programme qui trouve les mots à votre place ;</li>
        <li>
          attaquer ou perturber le site : chercher des failles, tenter de deviner des mots de
          passe, contourner les limitations, surcharger le serveur ou utiliser un programme
          automatique pour envoyer des requêtes ;
        </li>
        <li>accéder à un compte, à une conversation ou à des données qui ne sont pas les vôtres.</li>
      </ul>
      <p>
        Des limites techniques existent : nombre de tentatives de connexion, nombre de messages
        envoyés en peu de temps, taille des images (2 Mo) et des messages (500 caractères). Elles
        protègent le site et tous ses utilisateurs.
      </p>
      <p>
        Votre niveau, vos succès et votre place au classement sont visibles par les autres
        utilisateurs connectés. Un résultat obtenu en trichant ou en enfreignant ces conditions
        peut être supprimé.
      </p>

      <h2>5. Vos contenus</h2>
      <p>
        Vos contenus sont votre pseudo, votre biographie, votre avatar et vos messages. Vous en
        restez responsable. Vous ne devez publier que des contenus que vous avez le droit de
        publier : votre avatar, en particulier, doit être une image dont vous avez les droits.
      </p>
      <p>
        Vous nous autorisez à stocker vos contenus et à les montrer aux autres utilisateurs, comme
        l'explique la <Link to="/privacy">politique de confidentialité</Link>, pour faire
        fonctionner le site. Cette autorisation est gratuite, limitée à ce site, et prend fin
        quand le contenu est supprimé (voir les articles 7 et 8). Nous ne revendons pas vos
        contenus.
      </p>

      <h2>6. Chat, amis et blocage</h2>
      <ul>
        <li>
          Le <strong>chat général</strong> est lu par tous les utilisateurs connectés et son
          historique est conservé. Ne partagez rien que vous ne voulez pas voir lu par tous.
        </li>
        <li>
          Les messages d'une <strong>room</strong> sont lus par les personnes présentes dans la
          room (joueurs et spectateurs) et supprimés quand la room se ferme.
        </li>
        <li>
          Les <strong>messages privés</strong> sont lus par vous et la personne à qui vous écrivez.
          Les membres de l'équipe qui administrent la base de données y ont techniquement accès :
          ils ne les consultent pas, sauf pour traiter un signalement d'abus ou répondre à une
          obligation légale.
        </li>
        <li>
          Vous pouvez <strong>bloquer</strong> un utilisateur depuis son profil ou depuis votre
          conversation avec lui. Il ne peut alors plus vous écrire ni vous inviter, et vous ne
          recevez plus ses messages dans le chat général et les rooms. Vous pouvez le débloquer
          à tout moment depuis la page des amis.
        </li>
        <li>
          Une <strong>invitation à jouer</strong> est un message qui contient le code d'une room.
          Elle n'expire pas : si la room est fermée, le code ne mène plus à rien.
        </li>
      </ul>

      <h2>7. Modération et sanctions</h2>
      <p>
        Le site n'a pas de modération automatique et nous ne lisons pas les messages à l'avance.
        Si un contenu ou un comportement enfreint ces conditions, nous pouvons supprimer le
        contenu, suspendre ou supprimer le compte concerné, sans préavis quand c'est nécessaire.
        Pour signaler un abus : {REPORT_ABUSE}. Indiquez le pseudo concerné et, si possible, le
        message ou la partie en cause.
      </p>

      <h2>8. Fin de votre compte</h2>
      <p>
        Vous pouvez arrêter d'utiliser le site à tout moment. Le site n'a pas de bouton de
        suppression de compte : pour supprimer votre compte, écrivez à{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> depuis l'adresse e-mail du compte.
        Ce qui est effacé et ce qui est conservé sans votre nom est décrit dans la{" "}
        <Link to="/privacy">politique de confidentialité</Link> (article 9).
      </p>

      <h2>9. Disponibilité du service</h2>
      <p>
        Ce site est un projet pédagogique, fourni « tel quel », sans garantie de disponibilité
        ni de continuité. Il peut être interrompu, modifié ou remis à zéro à tout moment, par
        exemple pour une maintenance, une panne ou une mise à jour. Nous ne garantissons pas la
        conservation des comptes, des statistiques et des messages. Le service reste en ligne{" "}
        {END_OF_SERVICE}.
      </p>

      <h2>10. Responsabilité</h2>
      <p>
        Nous faisons de notre mieux pour que le site fonctionne et pour protéger vos données, mais
        nous ne pouvons pas garantir qu'il soit exempt d'erreurs. Dans les limites permises par la
        loi, nous ne sommes pas responsables des dommages liés à l'utilisation du site ou à son
        indisponibilité, ni des contenus publiés par les utilisateurs. Chaque utilisateur est
        responsable des contenus qu'il publie. Aucune disposition de ces conditions ne limite les
        droits que la loi vous reconnaît.
      </p>

      <h2>11. Propriété intellectuelle</h2>
      <p>
        Le site, son code source et son design sont l'œuvre de l'équipe. Licence du code :{" "}
        {CODE_LICENSE}. Les polices de caractères Bungee et Rubik, intégrées au site, sont
        distribuées sous la licence SIL Open Font License. Vous ne pouvez pas copier ou
        redistribuer le site, en dehors de ce que permet sa licence.
      </p>

      <h2>12. Données personnelles</h2>
      <p>
        Les données que nous collectons, pourquoi, qui les voit, combien de temps nous les
        gardons et vos droits sont décrits dans la{" "}
        <Link to="/privacy">politique de confidentialité</Link>.
      </p>

      <h2>13. Droit applicable</h2>
      <p>
        Ces conditions sont soumises au droit français. En cas de désaccord, nous cherchons
        d'abord une solution amiable : écrivez-nous. À défaut, les tribunaux suivants sont
        compétents : {COURTS}.
      </p>

      <h2>14. Contact</h2>
      <p>
        Pour toute question sur ces conditions, contactez{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </article>
  );
}