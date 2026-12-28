#!/usr/bin/env python3
"""Sur l'émulateur : ouvre l'app, se connecte à un faux serveur, puis touche une zone de la carte."""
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
    attendre('Eau : 0', 'Données de la carte')
    attendre('OpenStreetMap', 'Carte')
    time.sleep(5)
    capture('3-carte')
    l, h = map(int, re.findall(r'(\d+)x(\d+)', adb('shell', 'wm', 'size').decode())[-1])
    adb('shell', 'input', 'tap', str(l // 2), str(int(h * 0.45)))
    attendre('Zone essai', "Toucher une zone de la carte", 30)
    capture('4-zone')

    toucher(attendre('^Conseils|Conseils$', 'Onglet Conseils'))
    attendre('Comment pouvons', 'Conseils')
    time.sleep(2)
    capture('5-conseils')
    toucher(attendre('Passer en mode sombre', 'Bouton lune'))
    attendre('Passer en mode clair', 'Mode sombre')
    attendre('Comment pouvons', 'Rester sur Conseils après le changement de mode')
    capture('6-sombre')
    toucher(attendre('Signaler une inondation', 'Onglet Signaler'))
    toucher(attendre('^ ?Point noir', 'Cercles du signalement'))
    attendre('Prenez une photo', 'Étape 1 du signalement')
    time.sleep(1)
    capture('7-signaler')
    print("::notice::Ouverture, connexion, carte et toucher d'une zone, conseils, mode sombre et signalement : tout marche sur Android.")
finally:
    serveur.kill()
