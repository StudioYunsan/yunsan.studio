/* Yunsan Studio — music waves: three ribbons of thin lines, like a waveform drawn in light, that move with the music.
   In sync with the track itself, not a guess: tools/waves/analyse.py reads music.mp3 once and writes TRACK below
   (how loud the bass, mids and highs are 30 times a second, and every kick). The page asks sound.js where the track
   is right now (YS.audioClock, which allows for the speakers' delay) and looks that moment up: the bass lifts the
   ribbons, mids push them along, highs add ripple and each kick snaps them. Change music.mp3 → run
   `python3 tools/waves/analyse.py assets/audio/music.mp3` and paste its numbers into TRACK (and its ?v= into src).

   Behind everything: the canvas sits inside the section on screen, just above that section's background and
   under all of its content, so videos, the 3D studio, cards and words always cover the waves, never the other way round.
   Kept cheap: half resolution, no blend modes, 30 fps with music (10 fps drift without), nothing while hidden;
   light mode draws exactly the same picture, only less often (15 fps, 6 without music); reduced motion draws it once, still.

   Same in every browser (2026-11-16): the colours are the studio's own amber family written out here, not read from the
   page's CSS (a colour-mix() value from CSS draws in Chrome and is silently ignored by some canvases, so the ribbons came
   out different per browser), and light mode no longer changes the shape (it used to drop to one coarse line per ribbon,
   which is what Chrome showed whenever it switched the page to light mode). */
(function () {
  'use strict';
  var YS = window.YS = window.YS || {};
  var root = document.documentElement;
  var main = document.querySelector('main[data-tiles]');
  if (!main) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function lite() { return false; }     // (no light mode any more; kept so the drawing code below reads the same)

  var TRACK = { src: 'music.mp3?v=3', fps: 30, dur: 61.936, beat0: 0.476, bpm: 124,
    bass: 'WqfgU6040003HJJwuogZQHC003CC0XqngZSKMjnkV002nqjeZTMG720000f_-xjRbG6000029xwpibSKPkQWZJHYunhaSLGXILP708wvphdXRaZUQNI0d_q__zrXD003FD8pqjdWNFQUNIC50TsogZRJAFLOTVNLlrmfaSKHOMKJJAivSrhlRL500DWWPswnhZRJMdYTXRHVxtldUMDQDH6000qwqjkidaQHA600PsueadcN500AbbWuxqhaSJDVfgaPDSwslfXOF0CRZVG9msmhjfaTOF9510DyvsyWaV0000000kvphaSLZoWieWXQxvngYPHhkSifZXZtoicVPLPLFD80AntULD100002D90hsleXPIDFJMOPLOvqjbULC017TgbZrytkfbVYhfcbZTP_otjiRPA000887mzskdVMFQFAC303srjcVOGMDE9KNMjxphcXQNVQMJF7FzvMB2SXN600000fumeXQJDTfieXOEmpicUMEeiYOH96XqlffjfbhZUPLHBzpoNuo8J000caYjwpjcULF9OG8E30mqkdVNFWYDWbYVWuslghcYN920000nyUYYRC0000ZaYiypiaTLCMSVVWUBnrkdVOIkrolnhclttldXQPYWVVVR7j_yknlPH100LTRfvtnfXOISIEH860uyrjdVKKEF7KFBOvqmfaTOTTSPMH6rxmlS5DD710ZcXf_pjbSLC1EKI900qxqjaTLFEPWH00LtqjcYRLFC41000l_u_rRkF000020QysleWOGSRhUUaGpvqiaSJRV2NRVWbtrkcWOHGC84000gyfkkdR8000GNKLsuofZRJVUPHB80htngZQJIMHDFILYztmcidabXTRQQAfskpbYPB300NVTTpqkdVNEQebWZUIgxtleVOOjcZa91JusmfhebjdYVVQ6dxYTB2JI800HMIFpvpgYSLUSC0010exskcUMXlePTXUTvrlidXRSQNKIG6ayLazjQW000DIHEtuohaSLUDRQ9O5XtpiaSKCKiZWYIGtwpjljfaXNJE90Xzy___vbG00AYYUtumeWOFJIA2000XysleXPH0000HEHqtlbgaVcYTQKG3TzqsedRG500AXXUqqldVOFBD25000PwtlfXPHFXPTfYXuvphomjfhbXVSHVxfnhA0FC10DPMLjupiaTJBYhhaQBOvrleWPIJQTSeaXdsnfaRJSdbYWTGFs_yfUhF6000500lskcUOGF69F0B5AooibUMFI05AYaZtzsleXPKRPLIE6JvsjrqiN6003IE9lxpibSKNefedcVIqqkcTLFTaaaM70hsldYVPVlkjjicRn_tedcJD000OPMbtngYQIEGB36002prjcVMFeXaYL80itoigdXSH300000nujbZZPA00Jgjgp-snfXPJI000320rsldWOGMF64000WtnggjgmhZWUQJBw__vMoW0200PRMXsmhZSJEK9UAEH2nqkcTMD7L05aYVbtrkdVPJLJFEDA2rvqXMGA4000100XvphaTLFHA65442twqjcTKA004chfm_smeeYVdaVVUQ7q-qjdZIC100000OwrkdVNDUOTKJL2oupibSKWiZdQ80IvsmggaXQHA6300o_pWitkQ304edTY_tnfXPIUhkfXN8mtlgZQIPheWOJGSvpjnjgdcRMIHE0jy_tTcZ4300000JurleWNEObBPM82kwoibULP8RN000IwslfaTNNJHECA0mwnVJA00000000CstmfXPHBIEDEG7jwrkdULXmlgZC0FwvofnjgeaWVSPAbwufmfRJ1000002ppjcVMF6H76500fxrkbVNSicWbZYesrjdXQJRXWUSPD',
    mid: 'IVUYWZaadcdknkgMBFEGEGLJA200000000000000SfcZMBCKPONHCBDC75OJMOSUWWWZZbcaaMEJKOPQSQKD40000000000000KaYYPCJNSSTUTRQLD4HRPPPVVWYZZijieSJLOPPOLHE500000000000000McbaQEHKVVWadcbZSKQVTUVVVSTTTYZZYMEFHGHFDA0000020000000000CNLLJCIKKMLMMLLGA26ORTVRTRRTTYghgUMMMLKKMID500000000000000FbZXOACFNRSRLIHF814NUXbfedcbaXRSRREIKKLLLD60000000000000007abcXIMOPONQYXWSLDBNSSRVUVVYabccbWEJLMNNQOHB330000000000000VWUQFMOTXVWOMKHA15OTSVXZXYXYXdbXTFEIMOOSPKF810000000000005VVQLACGJMJQMLKIEBLeccVXRQSUXYcP8C0EORPLHIOUdijjRJD50001005dfcWDJSVaaeogYbccZchjljjhedcgtlWQRK30005gljhfeaJA841000000YdcXDCELKIcyxuqleYmnmjggddeedXZZZLA34ADSrmiegkkVIF80000000VbbdXeihiYUbcgknrqqroihfffgegzupdD138DHUwxtokeXTI44BEFGG8AaebbIEJTUQQbaUTSRQabaXbZbgddaquvskeRF800tvneaXWQ7DFJE00000cfebXZdffaTloqttrjYTXbfeccZYYltroYMF0000kkghfefYMJGA303000NTTTEBHSSOLbbcimoox___xvqlgdbcSJNPSVYZYXx-vrmhaWBA97000000ZfeeUMMSUSVotuuuqmfPOKOSUdqkdaSQSH54CFJQtrfVRSSYNTVYULKiXCOVWWgnrqldUkojaXWQZnjdWTUUYZdmokhcZccZUKdponnjffXNC79CEB50LUQThgcaTKFpwqieXQWknnmmifefhlnlkYTUXZbanmkigcYVORTSNHA953OddbRIMOPMHZhlonidcdZXWafjv__-yrkXWYYWSJamhgeebXD566307hYJRdaYaYVQSTQbjdgikkjgjnppolgebejYOWehfZQEMgmoqqnjPI8200AfffhoibhnnkeVJTaXUTSRTdedhhlllkhszvqeN939FJg_-uogXYcZSKGB8B94FbbZaZWURMIgyphcbZgcWZZbeehjjlqpmhfcVOF6e_vrmdaihaRE2009A5LhcXPAEHNLGRXacffYTWaddijjrrmgZQKXXYWTL7EehhhheZH330000I88OijiieaWVVVbrojgfcXYafhifcZVVevrkcWXYVRHIpmdXYZbOKHFE50gjZTfdefYROVWUWjkjhdaTWWfjkmlkeedXWZdWN9001RvqgaXXXMIJLQLA1000QQMOEPYcfdbfWVdilifimqstsqnieghhhlkheYPSrlcZVVVPDCB7005210ONLQHKPWVOa____ytmntwzzyxuoieldTKDNWZccfungcbbfXPIB3000000NQQQCNYbgbewsjZSORiqtutolhdbZrupkPC7ADIPjsvwyzxvkaRI95CGDCRTTTFFJHF7DVXXXYYUTalpsqnibXUvyulccbVND9szxwuoiTA627EHF800WbYafbYXVTUkfceedZdgjkkhebcadjiXTccaSI00prkddZXSB855000000KXWTEFIOQLM___xslcksx-zytqligjgWQL95DMQY__ztkdcYIHEA500000KTVYikfaYOOr___xvoeWXXadhilrtvtqoZWXaaYTlssstqlkhebVM8GgmkpplgSPTaigh___ytpg',
    high: 'eebZcURPPNMYMHPYbUYUF9774LR30SK0AV400000XUMMabTWK70000KR00YYONW900000VB06ZaSVP30000FT00PK02U100000baQOYYRSR90000JN00WSC9T800000MG05ZaRUO40000BP00PK00Q000000YSBCZZTTU600004Q00NF00R500000R705acVTT700003Q00SJ00U400000SJ06ZcVPVA00008U10NVKIXC00000QH04epmhdPGB300T70QQ00S400000OVNLfojfcNG8006U10PbRLUE00000NH00cplieRF6001R00MO00UE00000YdRLdpkfbME8102S10KWH9TO00000QL00ZnmfePFA100S40HR00PF00000MYJ8ZnmgdQFB200S70KX00OB00000MO00bnkgfRG8102S20GU00SJ01457NPBDcomjiZQRRSTdaXallbdbTUmlccttcmvtkiWNesqedRJQV81TM04jiZYdRLhsqheSFiwsjfVKMqhdcVOGkgYapZTirmjeSJaqljhPALV00OH00ikZUhXPYllfdSHq_ohbSORqgWaVGCjlbTpfSfstkhUKhvnfbVCAT40KO00iiYScOCZrrhhXKYstmeaLJbVUOR60elcUfaRZppkhWNgvpjcWHEfhUSR92giYQYJ5UkohhVISngUVP43djaWVD4gkZTtsejtpjfXMWzrhdYJFX909T00biYSeTMXnshhXKYsshbaJFjlgYbHAgkcUjhgXorhhUNStoefaI6UE0HS00gmdViYRWimhdTHU_tlgXQIfehRWH1aneWolPhptmfbOLrwgfWIAUF0DS10ZjcReTDRltigXLSxvmfbKHfXTSVA0lvkfcTHbrrojbRVxpfaaIEhcXHV90gzqbeTKTrspidUProjbaPNlonikcXepgatsmjvyqmjYWvxrijWRkuwiljWgsiZfgVZqtlkiXQu-ohhULfsleiZRZnhXr-mguyspkdYxzsklZSjleZdWNZodUhgURkqkhbNKw-pjkYQeqgaiWPf_ynmgWXowolgWT__uxqfhdXKAdTCZzsmmiWVotqkjYRw_qpkbYgpjXeZNXqhXmutmvxrmiXSnyphjYNSYC5WR7d-thkfTSqwsnkZRkndXdNBcphbiVKQmhWsslfnxtmkZTtynigYNfzrgqfWdojaaiVPowqlkZTpztghTOenibgcQPkgXmvmlowwpmfWq_wmmbUilhXeYPQplcejWPepnfgSHqytkkaQYqfWdVJRvyslkWSpvtjlaS__urtffcaMAYWCSyvohkWRpxrnmdTnyuqmfXepgffbRPplao_mloxtmncTkytkiaRQdJ9RWHJy-njiZUnuuonhafrhbhcZdopmjgaXnmfeqxpqvsnjeUn_snlgRQeL8OXC9kiXXeTMlutmlYQk_xlldTZulhjhXQllaZlpbgtpgkaMdxwjaWGJZE0WU30hiWWmaOXnmghYLn_trkgXQnjifdXJinbeqgdgvunoeVeyylmfSPdJ5NUF0hkYViRDgtxmkeUe-zpmhUViaZTcL8kpcXoeZfvsklZLf_ynmhWXnkhagTLmoeUdRETlogjZMOngVaXBFspdgfRKgmdXx-kpxsomfVZ-yllfVOcL6IYH0endUiXMZwwmneVb_xqmgWQmqoemWQioeXpnfhqtkieQSuunedIGYO0IXD0focTjdUVkohgaMU__pokXVoqlZePIcneUmqccyuonhXWvypjjWRbO8HYE2coeSfZJXtuqlfXW__onkaWjccUbNAi_wmndVYrtrmhYT-xmigTLimiZhTLn_ukmdVewxuomeZswohkbZ',
    kick: '00000000000J0000000000M000000n000000S000000t00000000000000_0000000000M0000000000U000000p000000R000000q00000000000000_0000000000K0000000000K000000q000000K000000d0000000E000000_0000000000Q0000000000Q000000i000000R0000000j000000M000000e0000000000W0000000000R000000g000000Q0000000e0000000000000-0000000000M0000000000T000000h0000000P000000c0000000000000p0000000000O0000000000W000000Z000000O0000000u000000E000000_0000000000K0000000000W000000i000000L0000000e000000Q000000t00000000000000_000000T000000a0000000P000000z000000E000000o0000000000P0000000000O0000000a000000000F000000000000000000r000000000F0000000000K0000000a000000N000000p000000F0000000m0000000000G000000000P0000000b000000O000000l000000J0000000p000000000J0000000000Q0000000o000000W000000x00000000000000_0000000000000_000000J0000000i000000R000000i00000000000000u0000000000H0000000000F000000l000000W000000t00000000000000t0000000000K0000000000J000000k000000T0000000b0000000000000l0000000000E0000000000O000000s000000W000000l0000000I000000_0000000000L0000000000H000000p000000R000000g0000000H000000_0000000000V0000000000P000000u000000N000000e00000000000000_0000000000W0000000000V000000k000000L0000000g000000I000000g0000000000P0000000000T000000k000000L0000000c000000J000000v0000000000K0000000000S000000Z000000F0000000l000000L000000z0000000000R0000000000P0000000U000000M000000r000000I000000o0000000000L0000000000N000000W0000000S000000o0000000000000a0000000000V0000000000M0000000a000000R000000_0000000000000y0000000000P0000000000M000000e0000000H000000u0000000000000p0000000000E0000000000I0000000c000000S000000s00000000000000f000000000G0000000000Q0000000d000000N000000a000000K0000000m000000000S0000000000Q0000000m000000R000000z00000000000000t0000000000F000000000L0000000t000000U000000s00000000000000w0000000000000t00000000000000_000000S000000x00000000000000u0000000000H0000000000I000000k000000N0000000a000000M000000' };

  /* the map, unpacked to 0..1 numbers, and the kicks as a list of times */
  var A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  function unpack(s) { var a = new Float32Array(s.length); for (var i = 0; i < s.length; i++) a[i] = A.indexOf(s[i]) / 63; return a; }
  var BASS = unpack(TRACK.bass), MID = unpack(TRACK.mid), HIGH = unpack(TRACK.high), KICK = unpack(TRACK.kick);
  var kicks = [];
  for (var ki = 0; ki < KICK.length; ki++) if (KICK[ki] > 0) kicks.push([ki / TRACK.fps, KICK[ki]]);
  function at(arr, t) { var f = t * TRACK.fps, i = Math.floor(f), j = (i + 1) % arr.length; i %= arr.length; return arr[i] + (arr[j] - arr[i]) * (f - Math.floor(f)); }
  function kickAt(t) {   // the latest kick at or before t, fading over about a fifth of a second
    var lo = 0, hi = kicks.length - 1, k = -1;
    while (lo <= hi) { var m = (lo + hi) >> 1; if (kicks[m][0] <= t) { k = m; lo = m + 1; } else hi = m - 1; }
    if (k < 0) return 0;
    var dt = t - kicks[k][0];
    return dt < 0.4 ? kicks[k][1] * Math.exp(-dt * 9) : 0;
  }

  var cv = document.createElement('canvas');
  cv.className = 'waves';
  cv.setAttribute('aria-hidden', 'true');
  var g = null;
  try { g = cv.getContext('2d', { alpha: true }); } catch (e) {}
  if (!g) return;
  var RES = 0.5;       // half resolution: thin soft lines look the same, at a quarter of the pixels
  var W = 0, H = 0, dirty = true;
  function size() {
    W = innerWidth; H = innerHeight;
    cv.width = Math.max(1, Math.round(W * RES)); cv.height = Math.max(1, Math.round(H * RES));
    g.setTransform(RES, 0, 0, RES, 0, 0);
    g.lineJoin = 'round';
    dirty = true;
  }
  size();
  addEventListener('resize', function () { size(); readColours(); measure(); });

  /* which section is on screen: the canvas moves into it (as its first child, so everything else in it paints on
     top), and the drawing is clipped to that section, so it never shows over the section above or below */
  var secs = [], host = null, tops = [], sy = scrollY, clipTop = 0, clipBot = 0;
  function measure() {
    secs = Array.prototype.filter.call(main.children, function (el) { return el.tagName === 'SECTION'; });
    sy = scrollY;
    tops = secs.map(function (el) { var r = el.getBoundingClientRect(); return [r.top + sy, r.bottom + sy]; });
    place();
  }
  function place() {
    var best = null, bestH = 0;
    for (var i = 0; i < secs.length; i++) {
      var a = Math.max(tops[i][0] - sy, 0), b = Math.min(tops[i][1] - sy, H);
      if (b - a > bestH) { bestH = b - a; best = i; }
    }
    if (best === null) return;
    clipTop = tops[best][0] - sy; clipBot = tops[best][1] - sy;
    if (host !== secs[best]) { host = secs[best]; host.insertBefore(cv, host.firstChild); }
    dirty = true;
  }
  addEventListener('scroll', function () { sy = scrollY; place(); }, { passive: true });
  setInterval(measure, 1500);        // sections grow and shrink as things load and open
  document.addEventListener('ys:tile', function (e) {
    measure();
    if (!still && e.detail && e.detail.changed) { kick = e.detail.dir || 1; swell = 1; }
  });

  /* colours: one warm family, the brand amber in the middle, honey above it and ember below, each ribbon fading out
     towards the left and right edges. Corporate gets the deeper amber inks that read on paper. A brighter core line
     runs through each ribbon. */
  var PAL = {
    dark: [['#f5b94e', '#ffd47a'], ['#f0a53a', '#ffbd52'], ['#e0703a', '#ff8d4f']],
    corporate: [['#c47a12', '#a2570a'], ['#a2570a', '#7f4206'], ['#b4521f', '#8a3a12']]
  };
  var grads = null;
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function ribbonPaint(hex) {   // the line colour across the screen: soft at both edges, full in the middle
    var gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, rgba(hex, 0)); gr.addColorStop(0.16, rgba(hex, 0.75)); gr.addColorStop(0.5, rgba(hex, 1));
    gr.addColorStop(0.84, rgba(hex, 0.75)); gr.addColorStop(1, rgba(hex, 0));
    return gr;
  }
  function readColours() {
    var theme = root.getAttribute('data-theme') === 'corporate' ? 'corporate' : 'dark', test = window.ysPaletteWaves && window.ysPaletteWaves();
    var pal = (test || PAL)[theme];
    grads = pal.map(function (c) { return [ribbonPaint(c[0]), ribbonPaint(c[1])]; });
    dirty = true;
  }
  document.addEventListener('ys:theme', readColours);
  readColours();
  measure();
  setTimeout(measure, 400);

  var kick = 0, swell = 0, sBass = 0, sMid = 0, sHigh = 0, gainMax = 0.0001;
  var last = performance.now(), t = still ? 7 : 0, acc = 0, blank = false, heldTill = 0;
  function frame(now) {
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    acc += dt * 1000;
    // (nothing while the loader or the opener covers the screen: they start once the first screen is showing)
    // (and for 1.8 s after the loader/opener lift, so the waves start after the first screen's footage, not with it)
    var held = YS.held && YS.held();
    if (held) heldTill = now + 1800;
    if (document.hidden || root.classList.contains('modal-open') || root.classList.contains('loading') || held || now < heldTill) {
      if (!blank) { g.clearRect(0, 0, W, H); blank = true; }
      return;
    }
    var light = lite();
    var clock = !still && YS.audioClock ? YS.audioClock() : null;
    if (clock && clock.src.indexOf(TRACK.src) < 0) clock = null;   // a different track than the map: drift without it
    var fps = still ? 4 : clock ? (light ? 15 : 30) : (light ? 6 : 10);
    if (acc < 1000 / fps) return;
    var step = still ? 0 : Math.min(0.25, acc / 1000); acc = 0;
    if (still && !dirty && !blank) return;
    blank = false; dirty = false;
    kick *= Math.pow(0.12, step); swell *= Math.pow(0.25, step);

    // the track at this very moment, scaled by how loud the music is in the mix (it fades in, and ducks for videos)
    var bass = 0, mid = 0, high = 0, hit = 0;
    if (clock) {
      gainMax = Math.max(gainMax * Math.pow(0.98, step), clock.gain, 0.0001);
      var mix = Math.min(1, clock.gain / gainMax);
      var tt = clock.t % TRACK.dur;
      bass = at(BASS, tt) * mix; mid = at(MID, tt) * mix; high = at(HIGH, tt) * mix; hit = kickAt(tt) * mix;
    }
    var k = 1 - Math.pow(0.0005, step);     // quick follow, so it stays on the beat
    sBass += (bass - sBass) * k; sMid += (mid - sMid) * k; sHigh += (high - sHigh) * k;
    t += step * (0.5 + sMid * 1.1 + hit * 1.6);
    g.clearRect(0, 0, W, H);
    var top = Math.max(0, clipTop), bot = Math.min(H, clipBot);
    if (bot - top < 4) return;
    g.save();
    g.beginPath(); g.rect(0, top, W, bot - top); g.clip();

    var amp = H * (0.012 + sBass * 0.022 + hit * 0.03 + swell * 0.02);
    var dx = 24;   // the same in light mode: light mode only draws less often, never a different picture
    for (var b = 0; b < 3; b++) {
      var baseY = H * (0.22 + b * 0.3) + Math.sin(t * 0.13 + b * 2) * H * 0.04 - kick * H * 0.05 - hit * H * 0.008 * (b - 1);
      for (var l = 0; l < 5; l++) {
        var core = l === 2;
        g.strokeStyle = grads[b][core ? 1 : 0];
        g.globalAlpha = Math.min(0.8, (core ? 0.5 : 0.16) + sBass * 0.1 + hit * (core ? 0.3 : 0.1));
        g.lineWidth = core ? 2.2 + hit * 1.6 : 1.4 + hit * 0.4;
        g.beginPath();
        for (var x = -dx; x <= W + dx; x += dx) {
          var u = x / W;
          var y = baseY + Math.sin(u * 5.2 + t * (0.5 + b * 0.12) + l * 0.2) * amp * (0.7 + l * 0.07) +
            Math.sin(u * 13 - t * 0.8 + b) * amp * (0.12 + sHigh * 0.3);
          if (x === -dx) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
    }
    g.restore();
  }
  // on the shared frame loop (core.js): nothing runs while the tab is hidden
  if (YS.soft) { /* drawn without the graphics card: the waves rest */ }
  else if (YS.loop) YS.loop(frame, { fps: 30 }); else (function f(n) { frame(n); requestAnimationFrame(f); })(performance.now());
})();
