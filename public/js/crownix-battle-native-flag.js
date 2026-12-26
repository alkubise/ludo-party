'use strict';
if (new URLSearchParams(location.search).get('boot')!=='0' && !location.hash.includes('ludo-admin')) document.documentElement.classList.add('cx-native-menu');
