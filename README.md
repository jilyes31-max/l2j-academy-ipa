# L2J Academy — IPA iPhone sans Xcode

App iPhone de **L2J Academy** (la version React Liquid Glass, noir et blanc)
emballée avec **Capacitor**. L'IPA est fabriqué **gratuitement par GitHub
Actions** sur un Mac de GitHub : **aucun Xcode à ouvrir sur ton Mac**.

> Principe : GitHub fabrique un IPA **non signé**. Ensuite **Sideloadly**
> le signe avec ton compte Apple gratuit et l'installe sur ton iPhone.
> Pas de compte Apple Developer payant (99 €/an) nécessaire.

## Ce qu'il y a dans ce dossier

| Dossier / fichier | Rôle |
|---|---|
| `src/`, `index.html` | L'app React L2J Academy (45 leçons, défi du jour, Boss…) |
| `capacitor.config.json` | Nom de l'app, identifiant `com.l2j.academy`, fond noir |
| `ios/` | Le projet iOS généré par Capacitor (icône noir/blanc « L2J ») |
| `.github/workflows/build-ipa.yml` | La recette GitHub Actions qui fabrique l'IPA |

## Étape 1 — Mettre ce dossier sur GitHub (une seule fois)

1. Sur github.com, crée un nouveau dépôt, par exemple `l2j-academy-ipa`
   (public = minutes macOS gratuites illimitées ; privé = quota mensuel gratuit).
2. Envoie le contenu de ce dossier dans le dépôt, branche `main`.
   (Jarvis peut le faire pour toi, demande-lui.)
3. C'est tout : à chaque envoi sur `main`, GitHub refabrique l'IPA tout seul.

## Étape 2 — Fabriquer l'IPA

1. Sur GitHub, ouvre ton dépôt → onglet **Actions**.
2. Clique sur **« Build IPA non signé (L2J Academy) »** → **Run workflow** → **Run workflow**.
   (Si tu viens d'envoyer du code sur `main`, ça tourne déjà tout seul.)
3. Attends la coche verte ✅ (quelques minutes).
4. Clique sur le run terminé → en bas, section **Artifacts** →
   télécharge **`L2J-Academy-unsigned-ipa`**.
5. Décompresse le zip téléchargé : dedans il y a **`L2J-Academy-unsigned.ipa`**.

## Étape 3 — Installer sur l'iPhone avec Sideloadly

1. Installe **Sideloadly** depuis le site officiel uniquement : **sideloadly.io**
   (version Mac). Ne le télécharge nulle part ailleurs.
2. Branche ton iPhone au Mac avec le câble. Déverrouille l'iPhone et
   appuie sur **« Se fier »** si l'iPhone le demande.
3. Ouvre Sideloadly : ton iPhone doit apparaître en haut.
4. Glisse **`L2J-Academy-unsigned.ipa`** dans la fenêtre Sideloadly.
5. Entre ton **identifiant Apple** (e-mail + mot de passe) **dans Sideloadly
   uniquement** — jamais dans un chat, jamais sur un autre site.
   Si Apple demande un code de validation (double authentification),
   tape le code reçu sur ton iPhone.
6. Clique **Start** et attends la fin (« Done »).
7. Sur l'iPhone, la première fois seulement :
   **Réglages → Général → VPN et gestion de l'appareil** →
   ton identifiant Apple → **Faire confiance**.
8. Ouvre **L2J Academy** depuis l'écran d'accueil. 🎉

## À savoir (compte Apple gratuit)

- **7 jours** : avec un compte Apple gratuit, l'app expire au bout de
  7 jours. Pour la relancer, rebranche l'iPhone et refais l'étape 3
  avec le même IPA (tes données restent, ne supprime pas l'app).
- **3 apps max** installées de cette façon en même temps.
- La progression dans l'app iPhone est **séparée** de celle du site
  Vercel : tu repars à 0 XP dans l'app, et elle est sauvegardée
  sur l'iPhone (localStorage de la WebView).
- Si Sideloadly dit que l'identifiant `com.l2j.academy` est déjà pris,
  change `appId` dans `capacitor.config.json` (ex. `com.l2j.academy2`),
  relance `npx cap sync ios`, renvoie sur GitHub et refabrique l'IPA.

## Mettre l'app à jour

1. Modifie l'app dans `src/` (ou demande à Jarvis).
2. Envoie sur GitHub (`main`) → nouvel IPA fabriqué automatiquement.
3. Réinstalle avec Sideloadly par-dessus l'ancienne version :
   ta progression est conservée.

## Dépannage

- **Le workflow échoue** : ouvre le run dans Actions, clique sur l'étape
  en rouge et lis le message. Envoie une capture à Jarvis.
- **Sideloadly ne voit pas l'iPhone** : câble, iPhone déverrouillé,
  « Se fier » accepté, et Sideloadly à jour.
- **« Impossible de vérifier l'app »** : refais l'étape 3.7 (Faire confiance).
- **L'app ne s'ouvre plus après 7 jours** : c'est l'expiration du compte
  gratuit, réinstalle avec Sideloadly (étape 3).
