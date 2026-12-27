// Предава кода за вход на приложението. Кодът е за еднократна употреба и без тайната на приложението не върши работа.
const kod = /^#([0-9a-f]{64})$/.exec(location.hash)?.[1], a = document.querySelector('#nazad');
history.replaceState(null, '', location.pathname);
if (kod) { a.href = `eu.buladmin.booking://vhod?kod=${kod}`; location.href = a.href; } else { document.querySelector('h1').textContent = 'Връзката е използвана'; document.querySelector('#tekst').textContent = 'Опитайте да влезете отново от приложението.'; a.hidden = true; }
