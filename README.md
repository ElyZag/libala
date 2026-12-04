# Libala

Libala réunit une invitation de mariage, un programme adapté à chaque invité et le suivi des confirmations. L’application est en français. Elle utilise Next.js, TypeScript, PostgreSQL, Prisma et Better Auth.

## Démarrer en développement

Il faut Node.js 22.12 ou une version LTS plus récente, pnpm et un PostgreSQL UTF-8. Le fichier Compose lance PostgreSQL 17 si vous avez Docker. Exécutez les commandes à la racine du dépôt.

~~~sh
docker compose up -d postgres
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
pnpm install --frozen-lockfile
pnpm db:generate
pnpm db:migrate
pnpm dev
~~~

Copiez le secret généré dans BETTER_AUTH_SECRET avant de démarrer l’application. Prisma charge le fichier .env pour les migrations locales. Sous PowerShell, utilisez Copy-Item .env.example .env.

### Démonstration

Les deux liens publics sont disponibles dès que Next.js tourne. Ils ne nécessitent ni compte, ni migration, ni import de données.

| Invitation | Chemin | Programme |
| --- | --- | --- |
| Famille Makiese | [/i/demo-famille](http://localhost:3000/i/demo-famille) | Mariage coutumier, civil, religieux et réception |
| Amina | [/i/demo-civil](http://localhost:3000/i/demo-civil) | Mariage civil, réception |

Nadia et David sont fictifs. Les photos de la démonstration ont été générées pour Libala. Les deux boucles instrumentales ont été composées et synthétisées pour le projet. Les réponses de démonstration sont validées sur le serveur, puis conservées dans le sessionStorage de l’onglet. Un autre navigateur ou une session indépendante reçoit une invitation sans réponse.

### Espace privé

Créez un premier compte via Better Auth depuis l’environnement d’administration. Définissez LIBALA_OWNER_EMAIL, LIBALA_OWNER_NAME et LIBALA_OWNER_PASSWORD dans l’environnement de la commande, puis lancez pnpm auth:provision. Choisissez un mot de passe d’au moins douze caractères. Retirez-le de l’environnement après l’opération. Accédez ensuite à [/connexion](http://localhost:3000/connexion) pour créer un mariage.

Le fuseau initial est Africa/Kinshasa. La date du mariage reste une date civile. Les heures des événements et la date limite sont interprétées dans le fuseau configuré, puis stockées sous forme d’instants. Un changement de fuseau conserve les instants des événements déjà enregistrés. La date limite est interprétée à nouveau à partir de la valeur locale affichée dans son champ.

Chaque mariage commence avec un programme vide. Dans « Événements », ajoutez uniquement ceux qui sont prévus pour ce mariage. Un programme peut se limiter au mariage coutumier.

Un lien est propre à un invité ou à une famille. Les réponses sont enregistrées par événement et peuvent être révisées jusqu’à la date limite. Révoquer ou régénérer un lien coupe son accès sans effacer les réponses. L’espace privé réserve une place par événement aux invitations individuelles. Une invitation familiale peut réserver jusqu’à cent places par événement.

## Variables d’environnement

| Variable | Développement | Préproduction et production |
| --- | --- | --- |
| APP_URL | http://localhost:3000 | Origine HTTPS du déploiement. En production, https://libala.e-studio.africa |
| DATABASE_URL | Valeur de .env.example avec Compose | Connexion PostgreSQL avec chiffrement TLS selon le fournisseur. Injecter aussi dans la tâche de migration |
| BETTER_AUTH_SECRET | Générer un secret aléatoire d’au moins 32 caractères | Secret distinct par environnement, stable entre les réplicas, conservé dans le gestionnaire de secrets |
| TRUSTED_IP_HEADER | Facultatif en accès direct. Le limiteur emploie alors un compteur global | En-tête d’IP réécrit par le proxy de confiance, par exemple x-real-ip. Bloquer l’accès direct au port Node.js |
| ALLOW_PUBLIC_SIGNUP | false par défaut, true pour essayer la création de compte depuis l’interface | false pour un service sur invitation. Provisionner les comptes depuis l’environnement d’administration |
| LIBALA_OWNER_EMAIL, LIBALA_OWNER_NAME, LIBALA_OWNER_PASSWORD | Uniquement pour la commande auth:provision | Variables temporaires de provisionnement |

APP_URL doit être une origine sans chemin ni paramètres. Elle sert au contrôle d’origine des requêtes, aux liens copiés ou partagés, aux URL canoniques et à Open Graph. Pour un autre port local, indiquez exactement l’origine ouverte dans le navigateur.

## Préparer le déploiement sur libala.e-studio.africa

### Capacités de l’hébergeur

- Un environnement Node.js 22.12+ compatible avec un serveur Next.js permanent, Prisma et Sharp, avec accès au registre npm lors du build. Un hébergement limité aux fichiers statiques ou à PHP ne suffit pas.
- Un accès réseau à un PostgreSQL UTF-8 persistant, avec des sauvegardes régulières et des tests de restauration. Les photos WebP et les MP3 autorisés sont conservés dans PostgreSQL sous forme binaire. Les sauvegardes de la base couvrent aussi les médias.
- Un reverse proxy HTTPS capable de transmettre les requêtes dynamiques, les requêtes Range pour l’audio et des fichiers d’au moins 16 Mio. Prévoyez une limite de 17 Mio côté proxy pour les imports, et des délais compatibles avec un transfert mobile.
- De la mémoire pour le traitement des images. Le serveur accepte des photos de 12 Mio et 36 mégapixels au maximum et les redimensionne jusqu’à 1 440 × 1 700. Les fichiers MP3 sont limités à 16 Mio. Chaque mariage peut conserver 18 photos et 4 MP3.

### Ordre des opérations

1. Préparer PostgreSQL, un utilisateur applicatif et une tâche de migration autorisée à modifier le schéma. Une connexion directe est préférable pour Prisma Migrate si le service utilise un pool de connexions.
2. Injecter les variables de l’environnement cible et exécuter pnpm install --frozen-lockfile, pnpm db:generate, pnpm db:migrate puis pnpm build. Ne lancer la migration qu’une fois pour chaque version.
3. Démarrer pnpm start derrière le proxy, avec un gestionnaire de processus ou la supervision de l’hébergeur. Préserver le nom d’hôte et le protocole d’origine à travers le proxy. Le proxy doit remplacer lui-même l’en-tête déclaré dans TRUSTED_IP_HEADER. Configurer les journaux pour masquer le jeton dans les chemins /i/ et /api/rsvp/.
4. Dans la zone DNS e-studio.africa, créer libala selon la cible fournie par l’hébergeur. Utiliser un CNAME pour un nom d’hôte ou un enregistrement A et éventuellement AAAA pour les adresses du serveur. Supprimer les enregistrements concurrents après validation par l’exploitant. Vérifier la résolution, émettre ou attacher un certificat couvrant libala.e-studio.africa, rediriger HTTP vers HTTPS et activer le renouvellement automatique.
5. Désactiver la mise en cache partagée des pages invitées, de l’espace privé et des réponses. Servir les cartes OG JPEG aux robots sans authentification. Les cartes choisies par le couple sont publiques. Les autres médias restent soumis à un lien valide ou à une session propriétaire.

Pour tester avant la production, utilisez un hôte de préproduction HTTPS distinct, une base séparée et l’APP_URL correspondante. Les deux routes de démo sont disponibles sur l’hôte de préproduction. Nettoyez périodiquement les entrées Throttle antérieures à une journée et les entrées RateLimit dont lastRequest (en millisecondes Unix) est antérieur à une journée. Si la fréquentation augmente, dimensionnez la base en fonction des médias et de la taille des sauvegardes.

## Vérifications

~~~sh
pnpm lint
pnpm test
pnpm exec tsc --noEmit
APP_URL=https://libala.e-studio.africa pnpm build
~~~

Les tests couvrent les programmes de démonstration, la génération des jetons, les règles de réponse, les conversions de fuseau horaire, la carte Open Graph et les plages audio.

### Contrôle HTTPS et WhatsApp après la mise en ligne

1. Vérifier la réponse HTTP avec curl -I http://libala.e-studio.africa/i/demo-famille. Elle doit rediriger vers l’URL HTTPS. Pour une préproduction, remplacez le domaine par son origine.
2. Récupérer le HTML avec curl -fsS -A 'WhatsApp/2.25' https://libala.e-studio.africa/i/demo-famille. Dans le head initial, contrôler og:title, og:description, og:image et og:url. Télécharger le JPEG désigné par og:image sans cookie et vérifier le code 200, le type image/jpeg et les dimensions 1200 × 630. Répéter avec un lien de test privé et vérifier l’absence de données invité dans les métadonnées.
3. Partager le lien de démo dans WhatsApp vers une discussion de test, avec l’aperçu activé. Vérifier la photo, les prénoms et la description. Ouvrir l’invitation depuis la discussion sur un Android d’entrée de gamme et dans le navigateur intégré. Essayer l’ouverture avec musique, la pause et l’ouverture sans musique.
4. Enregistrer une réponse, la modifier, puis vérifier le récapitulatif. Refaire le contrôle avec /i/demo-civil dans une autre session. Pour vérifier la persistance côté serveur, répéter le parcours avec une invitation de test créée depuis l’espace privé et vérifier le total par événement dans l’onglet « Réponses ».
5. Dans « Invitations », le lien partagé utilise par défaut la version courante de l’aperçu. Si le choix a été décoché, recocher « Utiliser un lien actualisé pour l’aperçu » après avoir enregistré la carte. L’image possède une nouvelle URL. La durée du cache de WhatsApp dépend du client. Pour un essai réellement neuf, privilégier un nouveau lien invité de test.

Le portrait de l’invitation reste privé par défaut. Dans « Personnaliser l’invitation », sélectionnez le portrait et cochez l’autorisation d’utiliser cette photo dans l’aperçu WhatsApp public pour l’appliquer aux liens du mariage. Sans cette autorisation, la photo d’aperçu déjà enregistrée est conservée. L’onglet « Aperçu WhatsApp » permet aussi de choisir une autre photo et son cadrage, ou de revenir à la carte Libala.

Conservez les descriptions WhatsApp sans nom d’invité, nombre de places, adresse ou repère d’un événement privé. Une fois une photo partagée, des copies peuvent subsister dans les caches de services externes.
