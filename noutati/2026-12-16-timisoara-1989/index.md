---
slug: timisoara-1989
title: "Timișoara, 16–25 decembrie 1989 — reconstituire cartografică și 3D a Revoluției"
authors: [vcraciunescu]
tags: [noutati]
image: /img/proiecte/timisoara89.jpg
---

Pe 16 decembrie, geo-spatial.org publică **[Timișoara, 16–25 decembrie 1989](https://timisoara89.geo-spatial.org/)** — o aplicație web interactivă, gratuită și cu sursă deschisă, care reconstituie pe harta orașului din 1989 și în scene 3D locurile și orele în care s-au desfășurat evenimentele Revoluției de la Timișoara, în memoria celor uciși și răniți.

<!-- truncate -->

![Timișoara, 16–25 decembrie 1989 — Harta Timișoarei din 1989 cu locurile în care au căzut victimele Revoluției](/img/proiecte/timisoara89.jpg)

Demersul propune o explorare spațio-temporală a celor zece zile din decembrie 1989, de la adunările din jurul casei parohiale reformate și Piața Maria până la momentele-cheie din Piața Operei, Calea Girocului, Podul Decebal, Calea Lipovei sau Calea Buziașului. Aplicația rulează integral în browser și îmbină cartografia istorică, modelarea 3D și sursele documentare publice într-un instrument dedicat memoriei și înțelegerii geografiei Revoluției.

### Ce oferă aplicația

- **Harta Timișoarei din 1989 și 30 de repere modelate 3D**: clădirile și trama stradală din OpenStreetMap și Overture Maps au fost filtrate cu ajutorul stratului *World Settlement Footprint Evolution* (DLR) pentru a păstra amprenta urbană a anului 1989, peste relieful Copernicus DEM GLO-30. Treizeci de clădiri și repere emblematice (printre care Opera și Teatrul Național, Catedrala Mitropolitană, Biserica reformată, sediul Comitetului Județean al PCR, Castelul Huniade, Podul Traian, Podul Decebal, Gara de Nord și Spitalul Județean) sunt modelate dedicat;
- **Cronologie interactivă și redare temporală**: 230 de momente documentate (213 din cronologia evenimentelor și 17 derivate din registrul victimelor) și 157 de dispozitive militare și de represiune, explorabile continuu pe axa timpului sau pas cu pas între momentele-cheie;
- **Registrul „Cei căzuți”**: listă comemorativă a victimelor extrase din surse istorice și judiciare (precum lucrările lui Bălan și Constantinescu și Rechizitoriul din 2019), cu legătură directă către locurile de pe hartă;
- **Opțiuni dedicate de vizualizare și accesibilitate**:
  - *Mod comemorativ* — păstrează harta 2D, văzută de sus, fără scene 3D și fără reconstituirea împușcăturilor, afișând doar locurile și numele celor căzuți;
  - *Mișcare redusă* — elimină tranzițiile ample și rotațiile automate ale camerei;
  - *Sunet sintetizat* — peisaj sonor generat direct în browser prin Web Audio API (fără înregistrări de arhivă), ce poate fi oprit oricând;
- **Transparență față de surse**: 91 de surse consultate (lucrări istorice, documente judiciare, arhive fotografice, mărturii, hărți topografice și planuri istorice) sunt listate direct în aplicație.

### Despre date și invitație la contribuții

O mare parte dintre materiale au fost prelucrate automat, iar unele surse istorice conțin ele însele contradicții privind orele, locurile sau denumirile de epocă ale străzilor și piețelor. Reconstituirea este un demers deschis și în continuă rafinare — semnalele, corecturile și completările din partea istoricilor, martorilor și membrilor comunității sunt binevenite prin formularul din aplicație sau la adresa [contact@geo-spatial.org](mailto:contact@geo-spatial.org).

### Tehnologii și cod deschis

Aplicația este dezvoltată cu **Three.js (WebGL)** (cu shadere proprii pentru hașuri, pete și ceață), **TypeScript**, **Vite**, **earcut** și **Web Audio API**. Pregătirea datelor geospațiale în sistemul de coordonate național **Stereo 70 (EPSG:3844)** a fost realizată cu **Python**, **GDAL**, **GeoPandas** și **Shapely**. Codul sursă este disponibil liber sub licență **MIT**.

### Resurse

- 🗺️ **[timisoara89.geo-spatial.org](https://timisoara89.geo-spatial.org/)** — aplicația interactivă;
- 💻 **[github.com/geospatialorg/timisoara89](https://github.com/geospatialorg/timisoara89)** — codul sursă (licență MIT).

Glorie eroilor!
