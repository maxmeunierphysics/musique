# Atelier musique

Petite app web d'entraînement musical (lecture de notes, accords, gammes, progressions).
Elle fonctionne entièrement sur l'appareil, hors connexion, sans compte ni publicité.

## Vie privée et sécurité

- Aucune donnée n'est envoyée ni reçue : l'app ne contacte aucun serveur. Une politique de sécurité (CSP) bloque toute connexion vers l'extérieur.
- Le micro (facultatif) sert uniquement à reconnaître les notes jouées. Le son est analysé en mémoire sur l'appareil, jamais enregistré ni transmis.
- Seuls les réglages et le meilleur score sont gardés, dans le stockage local de l'appareil.

## Ajouter une sous-app

1. Créer `app-xxx.js` qui appelle `M.register({ id, title, desc, color, icon, css, mount(el, ctx) })`. `mount` renvoie une fonction de nettoyage.
2. Ajouter `<script src="app-xxx.js"></script>` dans `index.html`, avant `app.js`.
3. Ajouter `'./app-xxx.js'` dans la liste `CORE` de `sw.js` et changer le numéro de version (`musique-v2`, etc.).

## Crédits et licences

- Code : écrit pour cette app, libre d'usage par son propriétaire.
- Symboles musicaux : police **Bravura** © Steinberg Media Technologies GmbH, sous licence SIL Open Font License 1.1 (voir `Bravura-OFL.txt`). Le fichier de la police est distribué sans modification.
- Sons : générés par synthèse dans le navigateur (aucun échantillon enregistré).
- Icônes et illustrations : originales.
