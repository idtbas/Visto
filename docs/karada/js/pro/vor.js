/* laeuft vor allem anderen: sagt der Seite, dass sie im Windows-Programm steckt */
(function () { var P = window.EIGA_PC, i = P && P.info || {}; window.EIGA_PRO = true; window.KARADA = { host: 'pc', pro: true, da: 1, lokal: { api: '/a/', k: i.schluessel || '', b: i.breite || 2560 } }; })();
