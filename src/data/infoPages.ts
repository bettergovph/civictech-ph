import type { Localized } from './i18n';

export type InfoPageSlug =
  | 'mission'
  | 'editorial-standards'
  | 'corrections'
  | 'volunteer'
  | 'privacy'
  | 'terms';

export interface InfoSection {
  heading: Localized;
  paragraphs: Localized<string[]>;
}

export interface InfoPageContent {
  slug: InfoPageSlug;
  kicker: Localized;
  title: Localized;
  deck: Localized;
  sections: InfoSection[];
  cta?: {
    label: Localized;
    href: string;
    route: 'civictools' | 'submit' | 'home' | 'contact';
  };
}

export const INFO_PAGES: Record<InfoPageSlug, InfoPageContent> = {
  mission: {
    slug: 'mission',
    kicker: { en: 'About · BetterGov.ph', fil: 'Tungkol · BetterGov.ph', ceb: 'Mahitungod · BetterGov.ph', ilo: 'Maipapan · BetterGov.ph' },
    title: { en: 'Our mission', fil: 'Aming misyon', ceb: 'Atong misyon', ilo: 'Ti misionmi' },
    deck: {
      en: 'An open, volunteer-run hub connecting Filipinos with civic technology, civil society organizations, and independent reporting on public data.',
      fil: 'Isang bukas at pinatatakbo ng mga boluntaryong sentro na nag-uugnay sa mga Pilipino sa civic technology, mga CSO, at malayang pag-uulat sa pampublikong datos.',
      ceb: 'Usa ka bukas ug gidumala sa mga boluntaryo nga sentro nga nagdugtong sa mga Pilipino sa civic technology, mga CSO, ug independenteng pagtaho sa pampublikong datos.',
      ilo: 'Maysa a nalukatan ken imatonan dagiti boluntario a sentro a mangikonekta kadagiti Pilipino iti civic technology, dagiti CSO, ken independiente a panagipadamag.',
    },
    sections: [
      {
        heading: {
          en: 'Why civictech.ph exists',
          fil: 'Bakit nabuo ang civictech.ph',
          ceb: 'Nganong natukod ang civictech.ph',
          ilo: 'Apay a nabukel ti civictech.ph',
        },
        paragraphs: {
          en: [
            'Across the Philippines, engineers, researchers, journalists, and Civil Society Organizations (CSOs) are building tools that make public budgets, procurement records, hazard maps, and government services easier to understand and use.',
            'Too often, these initiatives live in scattered repositories or social media threads. civictech.ph — continuing the open-source foundation of OpenBayan.org under BetterGov.ph — brings them together into one searchable directory across 15 public-interest sectors.',
          ],
          fil: [
            'Sa buong Pilipinas, ang mga inhinyero, mananaliksik, mamamahayag, at Civil Society Organization (CSO) ay gumagawa ng mga kasangkapang nagpapadali sa pag-unawa ng pambansang badyet, pagbili ng gobyerno, mapa ng sakuna, at serbisyo publiko.',
            'Kadalasan, kalat-kalat ang mga inisyatibong ito sa iba’t ibang repository o post sa social media. Pinagsasama-sama sila ng civictech.ph — bilang pagpapatuloy ng OpenBayan.org sa ilalim ng BetterGov.ph — sa iisang direktoryo na sumasaklaw sa 15 sektor.',
          ],
          ceb: [
            'Sa tibuok Pilipinas, ang mga engineer, tigdukiduki, tigbalita, ug Civil Society Organizations (CSOs) naghimo og mga himan nga nagpasayon sa pagsabot ug paggamit sa pampublikong badyet, rekord sa pagpalit, mapa sa katalagman, ug serbisyo sa gobyerno.',
            'Kasagaran, nagkatag kini nga mga inisyatibo sa lain-laing repository o post sa social media. Gitigom sila sa civictech.ph — isip pagpadayon sa OpenBayan.org ubos sa BetterGov.ph — sa usa ka direktoryo sa 15 ka sektor.',
          ],
          ilo: [
            'Iti intero a Pilipinas, dagiti engineer, agsuksukisok, agiwarwarnak, ken Civil Society Organizations (CSOs) ket agar-aramid kadagiti ramit a mangpalaka iti panangawat iti publiko a badyet, rekord ti panaggatang, ken serbisio ti gobierno.',
            'Masansan a naiwaras dagitoy nga inisiatiba iti nadumaduma a repository wenno social media. Pagtitiponen ida ti civictech.ph — kas panangituloy iti OpenBayan.org iti sidong ti BetterGov.ph — iti maymaysa a direktorio iti 15 a sektor.',
          ],
        },
      },
      {
        heading: {
          en: 'Open, independent, and user-centered',
          fil: 'Bukas, malaya, at nakatuon sa mamamayan',
          ceb: 'Bukas, independente, ug nakasentro sa katawhan',
          ilo: 'Nalukatan, independiente, ken nakapokus kadagiti umili',
        },
        paragraphs: {
          en: [
            'We operate independently of any government agency or political group, with zero ads and zero tracking. Our goal is a transparent, interoperable digital government ecosystem where open-source public tools are trusted, discovered, and sustainably maintained.',
          ],
          fil: [
            'Gumagana kami nang malaya mula sa anumang ahensya ng gobyerno o partidong pampulitika, nang walang patalastas at walang tracking. Layunin namin ang isang malinaw at nagtutulungang digital na pamamahala kung saan pinagkakatiwalaan at napapanatili ang mga bukas na kasangkapan.',
          ],
          ceb: [
            'Nag-operate kami nga independente gikan sa bisan unsang ahensya sa gobyerno o politikal nga grupo, walay ad ug walay tracking. Tumong namo ang usa ka transparent ug nagtinabangay nga digital nga pangagamhanan.',
          ],
          ilo: [
            'Agtrabahokami nga independiente manipud iti ania man nga ahensia ti gobierno wenno grupo ti politika, awan ti anunsio ken awan ti tracking. Panggepmi ti nalawag ken agtitinnulong a digital a panagturay.',
          ],
        },
      },
    ],
    cta: {
      label: { en: 'Explore the Directory →', fil: 'Galugarin ang Direktoryo →', ceb: 'Susiha ang Direktoryo →', ilo: 'Sukimaten ti Direktorio →' },
      href: '/civictools',
      route: 'civictools',
    },
  },
  'editorial-standards': {
    slug: 'editorial-standards',
    kicker: { en: 'Newsroom · Policy', fil: 'Newsroom · Patakaran', ceb: 'Newsroom · Palisiya', ilo: 'Newsroom · Pagannurotan' },
    title: { en: 'Editorial standards', fil: 'Pamantayang editoryal', ceb: 'Mga sumbanan sa editoryal', ilo: 'Pagannurotan ti editoryal' },
    deck: {
      en: 'How we report, verify data, separate opinion from reporting, and maintain independence across CivicTech Journal.',
      fil: 'Paano kami nag-uulat, nagbeberipika ng datos, naghihiwalay ng opinyon sa balita, at nagpapanatili ng kalayaan sa CivicTech Journal.',
      ceb: 'Giunsa namo pagtaho, pagmatuod sa datos, pagbulag sa opinyon gikan sa balita, ug pagmentinar sa kagawasan sa CivicTech Journal.',
      ilo: 'Kasano ti panagipadamagmi, panangpaneknek iti datos, panangilasin iti opinyon manipud iti damag, ken panangsalimetmet iti kinawayawaya.',
    },
    sections: [
      {
        heading: {
          en: 'Independence and transparency',
          fil: 'Kalayaan at transparency',
          ceb: 'Kagawasan ug transparency',
          ilo: 'Kinawayawaya ken transparency',
        },
        paragraphs: {
          en: [
            'CivicTech Journal is an independent, volunteer-driven newsroom of BetterGov.ph. We do not accept paid placements, sponsored articles, or funding conditioned on editorial coverage.',
            'Whenever contributors write about tools they helped build or organizations they belong to, that relationship is disclosed clearly in the article or byline.',
          ],
          fil: [
            'Ang CivicTech Journal ay isang malayang newsroom na pinatatakbo ng mga boluntaryo ng BetterGov.ph. Hindi kami tumatanggap ng bayad na artikulo o pondong may kondisyon sa aming pag-uulat.',
            'Sa tuwing nagsusulat ang isang kontribyutor tungkol sa kasangkapan o organisasyong bahagi siya, malinaw itong inihahayag sa artikulo o byline.',
          ],
          ceb: [
            'Ang CivicTech Journal usa ka independenteng newsroom nga gidumala sa mga boluntaryo sa BetterGov.ph. Wala kami modawat og bayad nga artikulo o pondo nga may kondisyon sa editoryal.',
            'Matag higayon nga mosulat ang kontribyutor bahin sa himan o organisasyon diin siya sakop, klaro kini nga gibutyag sa artikulo o byline.',
          ],
          ilo: [
            'Ti CivicTech Journal ket maysa nga independiente a newsroom nga imatonan dagiti boluntario ti BetterGov.ph. Saankami nga umawat kadagiti nabayadan nga artikulo wenno pondo nga addaan iti kondision.',
            'Tunggal agsurat ti kontribiutor maipapan kadagiti ramit wenno organisasion a pakipasetanna, nalawag a maipakaammo dayta iti artikulo wenno byline.',
          ],
        },
      },
      {
        heading: {
          en: 'Primary sources and reproducible data',
          fil: 'Pangunahing sanggunian at nasusuring datos',
          ceb: 'Panguna nga tinubdan ug masusi nga datos',
          ilo: 'Kangrunaan a nagtaudan ken masusukimat a datos',
        },
        paragraphs: {
          en: [
            'Data-driven stories link directly to primary public records — such as the General Appropriations Act, PhilGEPS notices, official agency portals, and open repositories — so readers can inspect and verify our findings.',
            'Reported features, explanatory guides, and Opinion essays are clearly labeled. Directory listings on /civictools reflect community and maintainer submissions reviewed by volunteers.',
          ],
          fil: [
            'Ang mga ulat na nakabatay sa datos ay direktang nakaugnay sa mga opisyal na pampublikong rekord — tulad ng General Appropriations Act, PhilGEPS, at bukas na repository — upang masuri mismo ng mambabasa.',
            'Malinaw na minamarkahan ang mga tampok na ulat, gabay, at sanaysay ng Opinyon. Ang mga entri sa /civictools ay mula sa kontribusyon ng komunidad na sinusuri ng mga boluntaryo.',
          ],
          ceb: [
            'Ang mga taho nga gibase sa datos direktang nag-link sa opisyal nga pampublikong rekord — sama sa General Appropriations Act, PhilGEPS, ug open repositories — aron masusi sa mga magbabasa.',
            'Klaro nga gimarkahan ang mga taho, giya, ug sanaysay sa Opinyon. Ang mga listahan sa /civictools gisusi sa mga boluntaryo.',
          ],
          ilo: [
            'Dagiti damag a naibasar iti datos ket direkta a naisilpo kadagiti opisial a publiko a rekord — kas iti General Appropriations Act, PhilGEPS, ken open repositories — tapno masusukimat dagiti agbasbasa.',
            'Nalawag a namarkaan dagiti damag, giya, ken salaysay ti Opinyon. Dagiti nailista iti /civictools ket sinukimat dagiti boluntario.',
          ],
        },
      },
    ],
    cta: {
      label: { en: 'Read our reporting →', fil: 'Basahin ang mga ulat →', ceb: 'Basaha ang among mga taho →', ilo: 'Basaen dagiti damagmi →' },
      href: '/',
      route: 'home',
    },
  },
  corrections: {
    slug: 'corrections',
    kicker: { en: 'Accountability · Public Record', fil: 'Pananagutan · Pampublikong Rekord', ceb: 'Tulubagon · Pampublikong Rekord', ilo: 'Panagsungbat · Publiko a Rekord' },
    title: { en: 'Corrections', fil: 'Mga pagwawasto', ceb: 'Mga pagtul-id', ilo: 'Dagiti panagkorehir' },
    deck: {
      en: 'When we get a fact, figure, event detail, translation, or directory record wrong, we fix it promptly and document the change openly.',
      fil: 'Kapag may mali kaming impormasyon, datos, detalye ng kaganapan, salin, o rekord sa direktoryo, agad namin itong itinatama at malinaw na itinatala.',
      ceb: 'Kon masayop kami sa impormasyon, numero, detalye sa hitabo, hubad, o rekord sa direktoryo, tul-iron namo kini dayon ug idokumento sa publiko.',
      ilo: 'No agbiddutkami iti impormasion, bilang, detalye ti pasamak, patarus, wenno rekord iti direktorio, korehirenmi a dagus ken idokumentomi.',
    },
    sections: [
      {
        heading: {
          en: '1. Articles, Opinion & multimedia',
          fil: '1. Mga artikulo, Opinyon at multimedia',
          ceb: '1. Mga artikulo, Opinyon ug multimedia',
          ilo: '1. Dagiti artikulo, Opinyon ken multimedia',
        },
        paragraphs: {
          en: [
            'Substantive factual errors in reported stories, explainers, data analyses, or event listings — including incorrect figures, agency citations, names, quotes, dates, or registration links — are corrected as soon as verified, with a dated correction note explaining what changed.',
            'Opinion essays reflect the views of their authors, but factual claims within Opinion pieces are held to the same verification and correction standard. For Video features, inaccuracies in captions, summaries, or source links are updated on the article page.',
            'Minor typographical, formatting, or broken-link fixes that do not alter meaning are updated directly.',
          ],
          fil: [
            'Ang mahahalagang pagkakamali sa katotohanan sa mga ulat, gabay, pagsusuri ng datos, o listahan ng kaganapan — tulad ng maling numero, sanggunian ng ahensya, pangalan, petsa, o link — ay itinatama agad kapag naberipika, at may kasamang petsa at tala kung ano ang binago.',
            'Ang mga sanaysay ng Opinyon ay sumasalamin sa pananaw ng may-akda, ngunit ang mga pahayag ng katotohanan dito ay saklaw ng parehong pamantayan sa pagwawasto. Para sa mga tampok na Bidyo, itinatama ang mga detalye o link sa pahina ng artikulo.',
            'Ang maliliit na pagkakamali sa baybay o sirang link na hindi nagbabago ng kahulugan ay direktang inaayos.',
          ],
          ceb: [
            'Ang dagkong sayop sa kamatuoran sa mga taho, explainer, pagtuki sa datos, o listahan sa hitabo — lakip ang sayop nga numero, ngalan sa ahensya, petsa, o link — gitul-id dayon kon mapamatud-an, uban ang petsa ug mubo nga sulat kon unsay giusab.',
            'Ang mga sanaysay sa Opinyon nagpakita sa panglantaw sa awtor, apan ang mga pahayag sa kamatuoran gisakop sa samang sumbanan sa pagtul-id. Sa mga Bidyo, gitul-id ang mga detalye o link sa panid sa artikulo.',
            'Ang gagmay nga sayop sa espeling o guba nga link nga dili makausab sa kahulogan direktang giayo.',
          ],
          ilo: [
            'Dagiti napateg a biddut iti kinapudno kadagiti damag, explainer, panagsukimat iti datos, wenno listaan ti pasamak — agraman ti di umiso a numero, nagan ti ahensia, petsa, wenno link — ket makorehir a dagus no mapaneknekan, addaan iti petsa ken nota no ania ti nabaliwan.',
            'Dagiti salaysay ti Opinyon ket mangipakita iti kapanunotan ti mannurat, ngem dagiti kinapudno a naibaga ket sakupen ti isu met laeng a pagannurotan ti panagkorehir. Kadagiti Video, makorehir dagiti detalye wenno link iti panid ti artikulo.',
            'Dagiti babassit a biddut iti ispeling wenno nadadael a link a saan a mangbaliw iti kaipapanan ket direkta a maurnos.',
          ],
        },
      },
      {
        heading: {
          en: '2. Civic Tools & CSO directory',
          fil: '2. Direktoryo ng Civic Tools at CSO',
          ceb: '2. Direktoryo sa Civic Tools ug CSO',
          ilo: '2. Direktorio ti Civic Tools ken CSO',
        },
        paragraphs: {
          en: [
            'If a project or Civil Society Organization listing on /civictools has an outdated stage (Planning, Alpha, Beta, Stable, Archived), broken website or repository link, or incorrect sector, anyone can submit an update through our public directory form (/civictools/submit#update).',
            'Every directory update creates a transparent Pull Request on GitHub so changes to the public catalog remain open and auditable.',
          ],
          fil: [
            'Kung ang isang proyekto o Civil Society Organization sa /civictools ay may lumang antas (Stage), sirang link, o maling sektor, maaaring magsumite ng update ang sinuman sa /civictools/submit#update.',
            'Bawat update sa direktoryo ay gumagawa ng pampublikong Pull Request sa GitHub upang manatiling malinaw at nasusuri ang kasaysayan nito.',
          ],
          ceb: [
            'Kon ang usa ka proyekto o Civil Society Organization sa /civictools adunay daan nga stage, guba nga link, o sayop nga sektor, bisan kinsa makasumiter og update pinaagi sa /civictools/submit#update.',
            'Matag update sa direktoryo naghimo og transparent nga Pull Request sa GitHub aron magpabiling bukas ug masusi ang kasaysayan niini.',
          ],
          ilo: [
            'No ti maysa a proyekto wenno Civil Society Organization iti /civictools ket addaan iti daan a stage, nadadael a link, wenno di umiso a sektor, mabalin ti asinoman nga agisumite iti update babaen ti /civictools/submit#update.',
            'Tunggal update iti direktorio ket mangaramid iti nalawag a Pull Request iti GitHub tapno agtalinaed a nalukatan ken masusukimat ti pakasaritaanna.',
          ],
        },
      },
      {
        heading: {
          en: '3. Newsletter dispatches & translations',
          fil: '3. Newsletter at mga salin',
          ceb: '3. Newsletter ug mga hubad',
          ilo: '3. Newsletter ken dagiti patarus',
        },
        paragraphs: {
          en: [
            'If a material factual error appears in The CivicTech Journal Weekly email dispatch, we correct the corresponding story on civictech.ph immediately and note the correction in the following issue when warranted.',
            'Because civictech.ph publishes in both English and Filipino, translation errors that alter the meaning of a report or policy summary are corrected promptly across both language editions.',
          ],
          fil: [
            'Kung may mahalagang pagkakamali sa ipinadalang isyu ng The CivicTech Journal Weekly, agad naming itinatama ang kaugnay na artikulo sa civictech.ph at itinatala ang pagwawasto sa susunod na isyu kung kinakailangan.',
            'Dahil naglalathala ang civictech.ph sa Ingles at Filipino, agad na itinatama ang mga pagkakamali sa pagsasalin na nakakaapekto sa kahulugan ng ulat.',
          ],
          ceb: [
            'Kon adunay dakong sayop sa gipadala nga isyu sa The CivicTech Journal Weekly, tul-iron namo dayon ang katugbang nga artikulo sa civictech.ph ug itala sa sunod nga isyu kon gikinahanglan.',
            'Tungod kay nagmantala ang civictech.ph sa lain-laing pinulongan, tul-iron dayon ang mga sayop sa paghubad nga makaapekto sa kahulogan sa taho.',
          ],
          ilo: [
            'No adda napateg a biddut iti naipatulod a ruar ti The CivicTech Journal Weekly, korehirenmi a dagus ti mainaig nga artikulo iti civictech.ph ken ilistami iti sumaruno a ruar no kasapulan.',
            'Gapu ta agipabpablaak ti civictech.ph iti nadumaduma a pagsasao, makorehir a dagus dagiti biddut iti panagipatarus a mangbaliw iti kaipapanan ti damag.',
          ],
        },
      },
      {
        heading: {
          en: '4. How to request a correction',
          fil: '4. Paano humiling ng pagwawasto',
          ceb: '4. Unsaon pagpangayo og pagtul-id',
          ilo: '4. Kasano ti agkiddaw iti panagkorehir',
        },
        paragraphs: {
          en: [
            'To report an error in any article, event listing, video page, or newsletter dispatch, reach out through our Contact & Newsroom Tip Line and select "Correction / Fact Check". Please include the page URL, the specific passage in question, and any supporting primary source (such as an official .gov.ph document, budget record, or public repository).',
          ],
          fil: [
            'Upang mag-ulat ng pagkakamali sa anumang artikulo, kaganapan, bidyo, o newsletter, makipag-ugnayan sa amin sa Contact & Newsroom Tip Line at piliin ang "Correction / Fact Check". Mangyaring isama ang URL ng pahina, ang bahaging may mali, at ang opisyal na sanggunian.',
          ],
          ceb: [
            'Aron i-report ang sayop sa bisan unsang artikulo, hitabo, bidyo, o newsletter, kontaka kami pinaagi sa Contact & Newsroom Tip Line ug pilia ang "Correction Request". Palihug ilakip ang URL sa panid, ang piho nga bahin nga adunay sayop, ug ang opisyal nga tinubdan.',
          ],
          ilo: [
            'Tapno i-report ti biddut iti ania man nga artikulo, pasamak, video, wenno newsletter, kontakenkami babaen ti Contact & Newsroom Tip Line ket pilien ti "Correction Request". Pangngaasi ta iraman ti URL ti panid, ti eksakto a paset a naikuestion, ken ti opisial a nagtaudan.',
          ],
        },
      },
    ],
    cta: {
      label: { en: 'Request a correction →', fil: 'Humiling ng pagwawasto →', ceb: 'Pangayo og pagtul-id →', ilo: 'Agkiddaw iti panagkorehir →' },
      href: '/contact',
      route: 'contact',
    },
  },
  volunteer: {
    slug: 'volunteer',
    kicker: { en: 'Get involved · BetterGov.ph', fil: 'Makisangkot · BetterGov.ph' },
    title: { en: 'Volunteer', fil: 'Magboluntaryo' },
    deck: {
      en: 'Help build, curate, and document Philippine civic technology — whether you write code, analyze budgets, design interfaces, or organize communities.',
      fil: 'Tumulong sa pagbuo, pag-ayos, at pagdodokumento ng civic technology sa Pilipinas — developer ka man, mananaliksik, designer, o manunulat.',
    },
    sections: [
      {
        heading: {
          en: 'Ways to contribute',
          fil: 'Mga paraan ng pagtulong',
        },
        paragraphs: {
          en: [
            'Developers & Data Wranglers: Maintain open-source civic tools, extract public datasets, and improve accessibility across local government portals.',
            'Researchers & Writers: Document existing civic tech projects and CSOs across our 15 sectors, verify public records, and pitch stories on open government.',
            'Designers & Testers: Audit mobile usability, test civic apps on low-bandwidth connections, and help make public information clear for every citizen.',
          ],
          fil: [
            'Mga Developer at Data Wrangler: Tumulong sa pagpapanatili ng mga open-source na kasangkapan at pag-aayos ng pampublikong dataset.',
            'Mga Mananaliksik at Manunulat: Magdokumento ng mga proyekto at CSO sa 15 sektor, at magsulat ng mga ulat tungkol sa bukas na pamamahala.',
            'Mga Designer at Tester: Suriin ang paggamit sa mobile at tiyaking malinaw at madaling gamitin ang pampublikong impormasyon.',
          ],
        },
      },
      {
        heading: {
          en: 'Start by adding a project or CSO',
          fil: 'Magsimula sa pagdagdag ng proyekto o CSO',
        },
        paragraphs: {
          en: [
            'Know a Philippine civic tech tool or Civil Society Organization that is missing from the directory? Submit it in two minutes — no coding required.',
          ],
          fil: [
            'May alam ka bang civic tech tool o Civil Society Organization sa Pilipinas na wala pa sa direktoryo? Isumite ito sa loob ng dalawang minuto.',
          ],
        },
      },
    ],
    cta: {
      label: { en: 'Submit a Project or CSO →', fil: 'Magsumite ng Proyekto o CSO →' },
      href: '/civictools/submit',
      route: 'submit',
    },
  },
  privacy: {
    slug: 'privacy',
    kicker: { en: 'Legal · Data & Privacy', fil: 'Legal · Datos at Privacy', ceb: 'Legal · Datos ug Privacy', ilo: 'Legal · Datos ken Privacy' },
    title: { en: 'Privacy Policy', fil: 'Patakaran sa Privacy', ceb: 'Patakaran sa Privacy', ilo: 'Polisiya ti Privacy' },
    deck: {
      en: 'Effective November 2026. How civictech.ph collects, uses, and protects your information with zero third-party ad tracking, in alignment with the Philippine Data Privacy Act of 2012 (RA 10173).',
      fil: 'Epektibo Nobyembre 2026. Paano kinokolekta, ginagamit, at pinoprotektahan ng civictech.ph ang iyong impormasyon nang walang ad tracking, alinsunod sa Data Privacy Act of 2012 (RA 10173).',
      ceb: 'Epektibo Nobyembre 2026. Giunsa pagkolekta, paggamit, ug pagpanalipod sa civictech.ph ang imong impormasyon nga walay ad tracking, uyon sa Data Privacy Act of 2012 (RA 10173).',
      ilo: 'Epektibo Nobiembre 2026. Kasano nga agurnong, agusar, ken mangsalaknib ti civictech.ph iti impormasionmo nga awan ti ad tracking, maitunos iti Data Privacy Act of 2012 (RA 10173).',
    },
    sections: [
      {
        heading: {
          en: '1. Information we collect and why',
          fil: '1. Impormasyong kinokolekta namin at bakit',
        },
        paragraphs: {
          en: [
            'You can read articles and browse the /civictools directory without creating an account. We collect personal information only when you voluntarily provide it through specific site features:',
            '• Reader & Contributor Accounts: When you sign in, authentication is handled by Clerk, which processes your email address, name, and session credentials to verify access.',
            '• Newsletter Subscriptions: When you subscribe to The CivicTech Journal Weekly, we store your email address and subscription status so we can deliver dispatches and process one-click unsubscribes.',
            '• Newsroom & Tip Line (/contact): Messages, story tips, and correction requests submitted through our contact form include the name, email address, and message details you choose to share.',
            '• Directory Submissions (/civictools/submit): Project and CSO submissions create public Pull Requests on GitHub and should not include private personal data.',
          ],
          fil: [
            'Maaari kang magbasa ng mga artikulo at mag-browse sa direktoryo ng /civictools nang hindi gumagawa ng account. Kinokolekta lamang namin ang personal na impormasyon kapag boluntaryo mo itong ibinigay:',
            '• Account ng Mambabasa at Kontribyutor: Kapag nag-sign in ka, pinangangasiwaan ng Clerk ang pagpapatunay gamit ang iyong email, pangalan, at session credentials.',
            '• Subscription sa Newsletter: Kapag nag-subscribe ka sa The CivicTech Journal Weekly, iniimbak namin ang iyong email address upang maipadala ang newsletter at maproseso ang pag-unsubscribe.',
            '• Newsroom at Tip Line (/contact): Ang mga mensahe, tip sa balita, at kahilingan sa pagwawasto ay naglalaman ng pangalan, email, at detalyeng pinili mong ipadala.',
            '• Pagsusumite sa Direktoryo (/civictools/submit): Gumagawa ito ng pampublikong Pull Request sa GitHub kaya hindi dapat maglagay ng pribadong personal na datos.',
          ],
        },
      },
      {
        heading: {
          en: '2. Zero ad tracking & infrastructure processors',
          fil: '2. Walang ad tracking at mga tagaproseso ng imprastraktura',
        },
        paragraphs: {
          en: [
            'civictech.ph runs zero third-party advertising networks, behavioral tracking pixels, or data-broker scripts. We never sell, rent, or trade reader data.',
            'To operate the platform reliably, we rely on essential infrastructure providers: Cloudflare Workers, D1, R2, and Turnstile (hosting, database storage, images, and spam prevention), Clerk (user authentication), Resend (transactional and newsletter email delivery), and GitHub (open-source code and public directory review). Each provider processes data solely as needed to deliver the service.',
          ],
          fil: [
            'Walang third-party advertising network, behavioral tracking pixel, o data-broker script sa civictech.ph. Hindi kami kailanman nagbebenta o nagpapahiram ng datos ng mambabasa.',
            'Upang mapatakbo nang maayos ang plataporma, gumagamit kami ng mga pangunahing tagapagbigay ng imprastraktura: Cloudflare Workers, D1, R2, at Turnstile (hosting, database, imbakan ng larawan, at pag-iwas sa spam), Clerk (authentication), Resend (pagpapadala ng newsletter), at GitHub (open-source code at pagsusuri ng direktoryo).',
          ],
        },
      },
      {
        heading: {
          en: '3. Your rights under the Data Privacy Act (RA 10173)',
          fil: '3. Mga karapatan mo sa ilalim ng Data Privacy Act (RA 10173)',
        },
        paragraphs: {
          en: [
            'Under the Philippine Data Privacy Act of 2012, you have the right to be informed, to access personal data we hold about you, to request correction of inaccurate records, and to request erasure or withdrawal of consent.',
            'You can unsubscribe from our newsletter at any time via the unsubscribe link in every email, manage or delete your account from your profile settings, or contact our editorial team directly to request data access or removal.',
          ],
          fil: [
            'Sa ilalim ng Philippine Data Privacy Act of 2012, may karapatan kang malaman, ma-access, maitama, o maipabura ang iyong personal na datos na hawak namin.',
            'Maaari kang mag-unsubscribe sa newsletter anumang oras gamit ang link sa bawat email, pamahalaan o tanggalin ang iyong account sa profile settings, o makipag-ugnayan sa aming editorial team.',
          ],
        },
      },
      {
        heading: {
          en: '4. Data retention, security & contact',
          fil: '4. Pagpapanatili ng datos, seguridad at pakikipag-ugnayan',
        },
        paragraphs: {
          en: [
            'All traffic to civictech.ph is encrypted via HTTPS/TLS, and editorial and subscriber databases are protected by role-based access controls. We retain personal data only for as long as necessary to fulfill the purpose for which it was collected or as required by applicable law.',
            'For privacy inquiries, data access requests, or security disclosures, please reach us through our Contact page.',
          ],
          fil: [
            'Lahat ng koneksyon sa civictech.ph ay naka-encrypt gamit ang HTTPS/TLS, at ang mga database ay protektado ng role-based access controls. Pinapanatili lamang namin ang datos hangga’t kinakailangan para sa layunin nito.',
            'Para sa mga katanungan tungkol sa privacy, pag-access ng datos, o seguridad, makipag-ugnayan sa amin sa pamamagitan ng pahina ng Contact.',
          ],
        },
      },
    ],
    cta: {
      label: { en: 'Contact our team →', fil: 'Makipag-ugnayan sa amin →', ceb: 'Kontaka ang among team →', ilo: 'Kontaken ti team-mi →' },
      href: '/contact',
      route: 'contact',
    },
  },
  terms: {
    slug: 'terms',
    kicker: { en: 'Legal · Terms & Licensing', fil: 'Legal · Mga Tuntunin at Lisensya', ceb: 'Legal · Mga Termino ug Lisensya', ilo: 'Legal · Dagiti Kondision ken Lisensia' },
    title: { en: 'Terms of Use', fil: 'Mga Tuntunin sa Paggamit', ceb: 'Mga Termino sa Paggamit', ilo: 'Dagiti Kondision ti Panagusar' },
    deck: {
      en: 'Effective December 2026. The terms governing your access to civictech.ph, editorial licensing, directory submissions, and public-interest disclaimers.',
      fil: 'Epektibo Disyembre 2026. Mga tuntuning sumasaklaw sa paggamit ng civictech.ph, lisensya ng nilalaman, pagsusumite sa direktoryo, at mga paalala.',
      ceb: 'Epektibo Disyembre 2026. Mga termino nga nagdumala sa paggamit sa civictech.ph, lisensya sa sulod, pagsumiter sa direktoryo, ug mga pahibalo.',
      ilo: 'Epektibo Disiembre 2026. Dagiti kondision a mangimatmaton iti panagusar iti civictech.ph, lisensia ti linaon, ken panagisumite iti direktorio.',
    },
    sections: [
      {
        heading: {
          en: '1. Acceptance of terms',
          fil: '1. Pagtanggap sa mga tuntunin',
        },
        paragraphs: {
          en: [
            'By accessing or using civictech.ph — including our newsroom reporting, newsletter, account features, and the Civic Tools & CSO directory — you agree to these Terms of Use and our Privacy Policy. civictech.ph is an independent, volunteer-run publication of BetterGov.ph.',
          ],
          fil: [
            'Sa pag-access o paggamit ng civictech.ph — kabilang ang aming mga ulat, newsletter, account, at direktoryo ng Civic Tools & CSO — sumasang-ayon ka sa mga Tuntuning ito at sa aming Patakaran sa Privacy. Ang civictech.ph ay isang malayang publikasyon ng BetterGov.ph.',
          ],
        },
      },
      {
        heading: {
          en: '2. Copyright, attribution & open licensing',
          fil: '2. Karapatang-ari, pagkilala at bukas na lisensya',
        },
        paragraphs: {
          en: [
            'Unless otherwise indicated, original reporting, essays, photography, and editorial graphics published on civictech.ph are © 2026 CivicTech Journal by BetterGov.ph and licensed under the Creative Commons Attribution 4.0 International License (CC BY 4.0): creativecommons.org/licenses/by/4.0.',
            'You may share, republish, translate, and adapt that content for any purpose, including commercially, as long as you credit CivicTech Journal by BetterGov.ph and the author, link to the original article and to the license, and indicate whether you made changes. You may not suggest that CivicTech Journal or BetterGov.ph endorses you or your use.',
            'The license does not cover photos, videos, or graphics credited to another source, content embedded from other platforms, or the CivicTech Journal and BetterGov.ph names and logos. These remain under their owners\' terms, and reusing them requires their permission.',
            'The platform\'s source code is released under the MIT License and maintained openly on GitHub. Directory entries describe third-party projects and organizations, whose names, logos, and linked resources belong to their respective owners.',
          ],
          fil: [
            'Maliban kung iba ang nakasaad, ang orihinal na mga ulat, sanaysay, larawan, at grapiko sa civictech.ph ay © 2026 CivicTech Journal ng BetterGov.ph at may lisensyang Creative Commons Attribution 4.0 International (CC BY 4.0): creativecommons.org/licenses/by/4.0.',
            'Malaya mong maibabahagi, mailalathalang muli, maisasalin, at maiaangkop ang nilalamang iyon para sa anumang layunin, kabilang ang komersyal, basta kilalanin mo ang CivicTech Journal ng BetterGov.ph at ang may-akda, mag-link ka sa orihinal na artikulo at sa lisensya, at banggitin mo kung may binago ka. Hindi mo maaaring ipahiwatig na ini-endorso ng CivicTech Journal o BetterGov.ph ikaw o ang iyong paggamit.',
            'Hindi saklaw ng lisensya ang mga larawan, video, o grapikong kinilala sa ibang pinagmulan, ang nilalamang naka-embed mula sa ibang plataporma, at ang mga pangalan at logo ng CivicTech Journal at BetterGov.ph. Nananatili ang mga ito sa ilalim ng tuntunin ng kani-kanilang may-ari, at kailangan ang kanilang pahintulot bago gamitin muli.',
            'Ang source code ng plataporma ay may lisensyang MIT at bukas na pinananatili sa GitHub. Inilalarawan ng mga entry sa direktoryo ang mga proyekto at organisasyon ng ibang partido; pag-aari ng kani-kanilang may-ari ang kanilang mga pangalan, logo, at naka-link na sanggunian.',
          ],
        },
      },
      {
        heading: {
          en: '3. Community submissions & acceptable use',
          fil: '3. Mga kontribusyon ng komunidad at tamang paggamit',
        },
        paragraphs: {
          en: [
            'When submitting projects, Civil Society Organizations, news tips, or updates, you confirm that the information provided is accurate to the best of your knowledge and does not infringe third-party rights or contain unlawful, defamatory, or malicious material.',
            'You agree not to disrupt site availability, bypass access controls, impersonate civictech.ph or BetterGov.ph contributors, or use automated tools to scrape or overload our APIs.',
          ],
          fil: [
            'Kapag nagsusumite ng proyekto, Civil Society Organization, tip sa balita, o update, pinatutunayan mong tama ang impormasyon sa abot ng iyong kaalaman at hindi ito lumalabag sa karapatan ng iba.',
            'Sumasang-ayon kang hindi guluhin ang operasyon ng site, iwasan ang access controls, magpanggap bilang kontribyutor ng civictech.ph o BetterGov.ph, o mag-overload ng aming mga API.',
          ],
        },
      },
      {
        heading: {
          en: '4. External links, disclaimers & governing law',
          fil: '4. Mga panlabas na link, paalala at batas na sumasaklaw',
        },
        paragraphs: {
          en: [
            'civictech.ph links to external government portals, CSO websites, and open-source repositories for public reference. Listing a project or linking to a third-party site does not constitute an endorsement or warranty of its availability, accuracy, or security.',
            'All content is provided "as is" for informational and civic-interest purposes and does not constitute legal or financial advice. These Terms are governed by the laws of the Republic of the Philippines.',
          ],
          fil: [
            'Nagbibigay ang civictech.ph ng mga link sa opisyal na portal ng gobyerno, website ng CSO, at open-source repository bilang pampublikong sanggunian. Ang pagkakalista sa direktoryo ay hindi garantiya ng seguridad o katumpakan ng panlabas na site.',
            'Ang lahat ng nilalaman ay ibinibigay para sa impormasyon lamang at hindi bumubuo ng legal o pinansyal na payo. Ang mga Tuntuning ito ay saklaw ng mga batas ng Republika ng Pilipinas.',
          ],
        },
      },
    ],
    cta: {
      label: { en: 'Contact our team →', fil: 'Makipag-ugnayan sa amin →', ceb: 'Kontaka ang among team →', ilo: 'Kontaken ti team-mi →' },
      href: '/contact',
      route: 'contact',
    },
  },
};
