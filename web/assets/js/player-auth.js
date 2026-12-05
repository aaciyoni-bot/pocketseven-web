import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
        import { signInWithCustomToken, getAuth, signInWithPopup, signInWithRedirect, getRedirectResult, GoogleAuthProvider, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
        import { getFirestore, collection, doc, setDoc, getDoc, getDocs, onSnapshot, query, where, updateDoc, addDoc, deleteDoc, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
        import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js";

        const firebaseConfig = {
            apiKey: "AIzaSyDbsVIveIov9NNl93xrBptO59ay75ISKhQ",
            authDomain: "pocketnine-51af8.firebaseapp.com",
            projectId: "pocketnine-51af8",
            storageBucket: "pocketnine-51af8.firebasestorage.app",
            messagingSenderId: "534883823774",
            appId: "1:534883823774:web:4753282adcbdda3c834b8f",
            measurementId: "G-2JJFE06XZM"
        };
        if(location.hostname !== 'pocketseven.com' && location.hostname !== 'www.pocketseven.com'){
  window.fb={auth:{}, onAuthStateChanged:(_,cb)=>{cb(null);return ()=>{}}, signIn:()=>location.assign('https://pocketseven.com'+(location.pathname.includes('/club')?'/club/':location.pathname.includes('/avatars')?'/avatars/':'/')),deviceGuest:()=>location.assign('https://pocketseven.com'+(location.pathname.includes('/club')?'/club/':location.pathname.includes('/avatars')?'/avatars/':'/'))};
  window.dispatchEvent(new Event('firebase-ready'));
} else {
        const app = initializeApp(firebaseConfig);
        const _auth = getAuth(app);
        window.fb = { auth: _auth, db: getFirestore(app), googleProvider: new GoogleAuthProvider(), signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut, collection, doc, setDoc, getDoc, getDocs, onSnapshot, query, where, updateDoc, addDoc, deleteDoc, runTransaction };
        const _fx = getFunctions(app);
        window.fb.fx = (name, data) => httpsCallable(_fx, name)(data).then(r => r.data);
        window.fb.deviceGuest = async (nickname) => {
            const storageKey = 'pocketseven.guest.device';
            let deviceKey = localStorage.getItem(storageKey);
            if (!deviceKey) {
                const bytes = crypto.getRandomValues(new Uint8Array(32));
                deviceKey = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
                localStorage.setItem(storageKey, deviceKey);
            }
            const {token, playerId} = await window.fb.fx('pkDeviceGuest', {deviceKey, nickname});
            await signInWithCustomToken(_auth, token);
            localStorage.setItem('pocketseven.guest.id', playerId);
        };
        // Robust Google sign-in: popup FIRST on every device. signInWithRedirect
        // breaks on modern mobile browsers when authDomain (…firebaseapp.com)
        // differs from the app origin — Chrome/Safari storage partitioning drops
        // the returned auth state, so sign-in silently fails. Popup returns via
        // postMessage and works cross-origin. Redirect is only a last resort.
        window.fb.signIn = async () => {
            try {
                return await signInWithPopup(_auth, window.fb.googleProvider);
            } catch (e) {
                const code = (e && e.code) || '';
                // user dismissed the popup — don't yank them into a redirect
                if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' || code === 'auth/user-cancelled') return;
                try { return await signInWithRedirect(_auth, window.fb.googleProvider); }
                catch (e2) { alert('Sign-in failed: ' + (e2 && e2.message ? e2.message : e2)); }
            }
        };
        // Complete any pending redirect sign-in on load (onAuthStateChanged then fires).
        getRedirectResult(_auth).catch(() => {});
        window.dispatchEvent(new Event('firebase-ready'));
        }