#!/usr/bin/env python3
"""Sur l'émulateur : ouvre l'app, se connecte à un faux serveur, puis parcourt l'accueil, la carte, les conseils et le profil."""
import os, re, subprocess, sys, time
import xml.etree.ElementTree as ET

APP = 'ci.flowmanage.app'
os.makedirs('captures', exist_ok=True)


def adb(*a):
    return subprocess.run(['adb', *a], capture_output=True, timeout=120).stdout


def ecran():
    adb('shell', 'uiautomator', 'dump', '/sdcard/e.xml')
    try:
        return list(ET.fromstring(adb('exec-out', 'cat', '/sdcard/e.xml')).iter('node'))
    except ET.ParseError:
        return []


def capture(nom):
    with open(f'captures/{nom}.png', 'wb') as f:
        f.write(adb('exec-out', 'screencap', '-p'))


def texte(n):
    return n.get('text', '') + ' ' + n.get('content-desc', '')


def toucher(n):
    x1, y1, x2, y2 = map(int, re.findall(r'\d+', n.get('bounds')))
    adb('shell', 'input', 'tap', str((x1 + x2) // 2), str((y1 + y2) // 2))


def champs():
    return [n for n in ecran() if n.get('class') == 'android.widget.EditText']


def echouer(etape):
    capture('echec')
    journal = adb('logcat', '-d').decode(errors='replace')
    with open('captures/journal.txt', 'w') as f:
        f.write(journal)
    vus = ' | '.join(t for t in (texte(n).strip() for n in ecran()) if t)[:900]
    erreurs = [l[31:] for l in journal.splitlines() if re.search(r'E AndroidRuntime: |ReactNativeJS: |Caused by', l)][:25]
    msg = f"{etape}\nÀ l'écran : {vus}\n" + '\n'.join(erreurs)
    print('::error::' + msg.replace('%', '%25').replace('\r', '').replace('\n', '%0A'))
    sys.exit(1)


def attendre(motif, etape, secondes=90):
    fin = time.time() + secondes
    while time.time() < fin:
        for n in ecran():
            if re.search(motif, texte(n)):
                return n
        time.sleep(2)
    echouer(f'{etape} : « {motif} » introuvable.')


serveur = subprocess.Popen(['node', 'scripts/faux-serveur.js'])
try:
    if subprocess.run(['adb', 'install', '-r', 'android/app/build/outputs/apk/release/app-release.apk']).returncode:
        echouer('Installation refusée')
    for p in ('ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'POST_NOTIFICATIONS'):
        adb('shell', 'pm', 'grant', APP, f'android.permission.{p}')
    adb('logcat', '-c')
    adb('shell', 'am', 'start', '-W', '-n', f'{APP}/.MainActivity')
    attendre('Voyez le risque', 'Ouverture')
    capture('1-accueil')
    toucher(attendre('Passer', 'Accueil'))
    attendre('Se connecter', 'Connexion')
    if len(champs()) < 2:
        echouer('Champs de connexion introuvables')
    toucher(champs()[0])
    adb('shell', 'input', 'text', 'essai@flowmanage.test')
    adb('shell', 'input', 'keyevent', '66')  # touche « Suivant » du clavier
    time.sleep(2)
    adb('shell', 'input', 'text', 'motdepasse-essai')
    time.sleep(1)
    capture('2-connexion')
    adb('shell', 'input', 'keyevent', '66')  # touche « OK » du clavier
    attendre('Rien à signaler', "Situation sur l'accueil")
    attendre('29', 'Météo sur l’accueil')
    time.sleep(2)
    capture('3-accueil-meteo')
    toucher(attendre('^ ?Carte$', 'Onglet Carte'))
    attendre('OpenStreetMap', 'Carte')
    time.sleep(5)
    l, h = map(int, re.findall(r'(\d+)x(\d+)', adb('shell', 'wm', 'size').decode())[-1])
    adb('shell', 'input', 'tap', str(l // 2), str(int(h * 0.4)))
    attendre('Zone essai', 'Toucher un endroit de la carte', 30)
    time.sleep(1)
    capture('4-endroit')
    toucher(attendre('Fermer', 'Fermer la fiche'))
    toucher(attendre('^ ?Accueil$', 'Onglet Accueil'))
    toucher(attendre('^ ?Conseils$', 'Raccourci Conseils'))
    attendre('Comment pouvons', 'Conseils')
    time.sleep(2)
    capture('5-conseils')
    adb('shell', 'input', 'keyevent', '4')  # bouton retour
    toucher(attendre('^ ?Profil$', 'Onglet Profil'))
    attendre('Sentinelle', 'Badges')
    toucher(attendre('Passer en mode sombre', 'Bouton lune'))
    attendre('Passer en mode clair', 'Mode sombre')
    capture('6-profil-sombre')
    toucher(attendre('Signaler une inondation', 'Onglet Signaler'))
    toucher(attendre('^ ?Point noir', 'Cercles du signalement'))
    attendre('Prenez une photo', 'Étape 1 du signalement')
    time.sleep(1)
    capture('7-signaler')
    print("::notice::Ouverture, connexion, météo, carte et fiche d'un endroit, conseils, badges, mode sombre et signalement : tout marche sur Android.")
finally:
    serveur.kill()
