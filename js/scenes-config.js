// Declarative 360° scenes, yaw defaults, navigation arrows, hotspots, and guide texts

export const NAV_ARROW_CONFIG = {
      '1': [
        {
          angle: -0.08,
          dist: 4.4,
          rotY: 0.08,
          targetSite: '2',
          targetTitle: 'Site 2 • Cour Centrale'
        }
      ],
      '2': [
        {
          angle: -0.04,
          dist: 4.4,
          rotY: 0.04,
          targetSite: '3',
          targetTitle: 'Site 3 • Mos Espa'
        },
        {
          angle: 3.14,
          dist: 4.4,
          rotY: -3.14,
          targetSite: '1',
          targetTitle: 'Site 1 • Vue sur Mos Espa'
        },
        {
          angle: 4.74,
          dist: 4.4,
          rotY: -4.74,
          targetSite: '10',
          targetTitle: 'Site 10 • Intérieur',
          isEnter: true
        }
      ],
      '3': [
        {
          angle: 3.43,
          dist: 4.4,
          rotY: -3.43,
          targetSite: '2',
          targetTitle: 'Site 2 • Cour Centrale'
        },
        {
          angle: 1.56,
          dist: 4.4,
          rotY: -1.56,
          targetSite: '4',
          targetTitle: 'Site 4 • Arche Centrale',
          isEnter: true
        },
        {
          angle: 5.95,
          dist: 4.4,
          rotY: -5.95,
          targetSite: '5',
          targetTitle: 'Site 2 • Le marché de Mos Espa',
          isSceneTransfer: true
        },
        {
          angle: 2.54,
          dist: 4.4,
          rotY: -2.54,
          targetSite: '11',
          targetTitle: 'Site 11 • Intérieur',
          isEnter: true
        }
      ],
      '4': [
        {
          angle: 3.14,
          dist: 4.4,
          rotY: -3.14,
          targetSite: '3',
          targetTitle: 'Site 3 • Mos Espa',
          isEnter: true
        },
        {
          angle: 1.57,
          dist: 6.2,
          rotY: 0,
          targetSite: '5',
          targetTitle: 'Site 2 • Le marché de Mos Espa',
          isTeleport: true
        }
      ],
      '5': [
        {
          angle: 1.78,
          dist: 4.4,
          rotY: -1.78,
          targetSite: '3',
          targetTitle: 'Site 3 • Mos Espa',
          isSceneTransfer: true
        },
        {
          angle: 0.79,
          dist: 4.4,
          rotY: -0.79,
          targetSite: '6',
          targetTitle: 'Site 6 • Mos Espa'
        },
        {
          angle: 4.35,
          dist: 4.4,
          rotY: -4.35,
          targetSite: '7',
          targetTitle: 'Site 3 • Les ruelles de Mos Espa',
          isSceneTransfer: true
        },
        {
          angle: 5.10,
          dist: 4.4,
          rotY: -5.10,
          targetSite: '8',
          targetTitle: 'Site 8 • Boutique de Watto',
          isEnter: true
        }
      ],
      '6': [
        {
          angle: 1.72,
          dist: 4.4,
          rotY: -1.72,
          targetSite: '5',
          targetTitle: 'Site 2 • Le marché de Mos Espa'
        }
      ],
      '7': [
        {
          angle: 3.83,
          dist: 4.4,
          rotY: -3.83,
          targetSite: '5',
          targetTitle: 'Site 2 • Le marché de Mos Espa',
          isSceneTransfer: true
        },
        {
          angle: 5.40,
          dist: 4.4,
          rotY: -5.40,
          targetSite: '12',
          targetTitle: 'Site 3 • Les ruelles de Mos Espa'
        },
        {
          angle: -0.06,
          dist: 4.4,
          rotY: 0.06,
          targetSite: '9',
          targetTitle: 'Site 9 • Intérieur',
          isEnter: true
        }
      ],
      '8': [
        {
          angle: 5.02,
          dist: 4.4,
          rotY: -5.02,
          targetSite: '5',
          targetTitle: 'Site 2 • Le marché de Mos Espa',
          isEnter: true
        },
        {
          angle: 1.88,
          dist: 4.8,
          rotY: 0,
          targetTitle: 'Coffre Starway',
          isTeleport: true
        }
      ],
      '9': [
        {
          angle: 2.92,
          dist: 4.4,
          rotY: -2.92,
          targetSite: '7',
          targetTitle: 'Site 3 • Les ruelles de Mos Espa',
          isEnter: true
        },
        {
          angle: 6.06,
          dist: 4.8,
          rotY: 0,
          targetTitle: 'Coffre Starway',
          isTeleport: true
        }
      ],
      '10': [
        {
          angle: 0.66,
          dist: 4.4,
          rotY: -0.66,
          targetSite: '2',
          targetTitle: 'Site 2 • Cour Centrale',
          isEnter: true
        },
        {
          angle: 3.80,
          dist: 4.8,
          rotY: 0,
          targetTitle: 'Coffre Starway',
          isTeleport: true
        }
      ],
      '11': [
        {
          angle: 4.18,
          dist: 4.4,
          rotY: -4.18,
          targetSite: '3',
          targetTitle: 'Site 3 • Mos Espa',
          isEnter: true
        },
        {
          angle: 0.90,
          dist: 4.8,
          rotY: 0,
          targetTitle: 'Coffre Starway',
          isTeleport: true
        }
      ],
      '12': [
        {
          angle: 3.86,
          dist: 4.4,
          rotY: -3.86,
          targetSite: '7',
          targetTitle: 'Site 3 • Les ruelles de Mos Espa'
        },
        {
          angle: 0.44,
          dist: 4.4,
          rotY: -0.44,
          targetSite: '3',
          targetTitle: 'Site 3 • Mos Espa',
          isSceneTransfer: true
        }
      ],
      '13': [
        {
          angle: 0.0,
          dist: 4.4,
          rotY: 0.0,
          targetSite: '14',
          targetTitle: 'Site 4 • Ong Jemel'
        }
      ],
      '14': [
        {
          angle: 3.14,
          dist: 4.4,
          rotY: -3.14,
          targetSite: '13',
          targetTitle: 'Site 4 • Ong Jemel'
        }
      ]
    };

export const SCENE_DEFAULT_YAW = {
      '1': 4.13,
      '2': 0.0,
      '3': 1.68,
      '4': 0.0,
      '5': 5.10,
      '6': 4.46,
      '7': 0.06,
      '11': 0.25,
      '12': 0.25,
      '13': 0.0,
      '14': 0.0
    };

export const INFO_HOTSPOT_CONFIG = {
      '1': [
        {
          angle: 4.13,
          dist: 115,
          y: 29.4,
          audioKey: 'gateways',
          i18n: {
            fr: {
              place: 'Mos Espa • Ong Jemel, Tozeur',
              title: 'Aux portes de Mos Espa',
              text: "Bienvenue aux abords de Mos Espa ! Depuis cette dune, l'horizon s'ouvre sur le désert d'Ong Jemel. Tournez à droite pour apercevoir la légendaire Mos Espa !"
            },
            en: {
              place: 'Mos Espa • Ong Jemel, Tozeur',
              title: 'Gateways to Mos Espa',
              text: 'Welcome to the outskirts of Mos Espa! From this dune, the horizon opens onto the Ong Jemel desert. Turn right to see the legendary Mos Espa!'
            },
            ar: {
              place: 'موس إسبا • عنق الجمل، توزر',
              title: 'أطراف موس إسبا',
              text: 'مرحباً بكم على أطراف موس إسبا! من فوق هذا الكثيب ينفتح الأفق على صحراء عنق الجمل. التفتوا يميناً لمشاهدة مدينة موس إسبا الأسطورية!'
            }
          }
        }
      ],
      '3': [
        {
          angle: 1.48,
          dist: 115,
          y: 28.0,
          audioKey: 'arch',
          i18n: {
            fr: {
              place: 'Mos Espa • Ong Jemel, Tozeur',
              title: 'Arche Centrale de Mos Espa',
              text: "Voici l'arche centrale emblématique de Mos Espa, construite en 1997 au cœur du désert d'Ong Jemel près de Tozeur pour le tournage de Star Wars : La Menace Fantôme. Elle relie l'esplanade principale aux ruelles et échoppes d'artisans du village."
            },
            en: {
              place: 'Mos Espa • Ong Jemel, Tozeur',
              title: 'Mos Espa Central Arch',
              text: 'This is the iconic central arch of Mos Espa, built in 1997 in the Ong Jemel desert near Tozeur for Star Wars: The Phantom Menace. It connects the main plaza to the village alleys and local artisan stalls.'
            },
            ar: {
              place: 'موس إسبا • عنق الجمل، توزر',
              title: 'القوس المركزي لموس إسبا',
              text: 'هذا هو القوس المركزي الشهير لمدينة موس إسبا، الذي بُني عام 1997 في صحراء عنق الجمل قرب توزر لتصوير فيلم حرب النجوم، ويربط الساحة الرئيسية بأزقة القرية وأكشاك الحرفيين.'
            }
          }
        },
        {
          angle: 4.08,
          dist: 115,
          y: 26.0,
          audioKey: 'vaporator',
          i18n: {
            fr: {
              place: 'Mos Espa • Esplanade Principale',
              title: "Vaporisateur d'humidité",
              text: "Ce vaporisateur d'humidité emblématique de Tatooine est conçu dans l'univers de Star Wars pour capter l'eau de l'air désertique. Cet accessoire original du tournage est resté conservé sur place à Ong Jemel."
            },
            en: {
              place: 'Mos Espa • Main Plaza',
              title: 'Moisture Vaporator',
              text: 'This iconic Tatooine moisture vaporator is designed in the Star Wars universe to harvest water from the desert air. This original film prop remains standing on-site at Ong Jemel.'
            },
            ar: {
              place: 'موس إسبا • الساحة الرئيسية',
              title: 'مكثف الرطوبة',
              text: 'يُعد مكثف الرطوبة هذا من المعالم الشهيرة في كوكب تاتوين لاستخلاص المياه من هواء الصحراء، وهو مجسم أصلي من موقع التصوير لا يزال قائماً في عنق الجمل.'
            }
          }
        }
      ],
      '5': [
        {
          angle: 4.98,
          dist: 115,
          y: 27.0,
          audioKey: 'watto',
          i18n: {
            fr: {
              place: 'Mos Espa • Quartier des Artisans',
              title: 'Atelier à double cône (Boutique de Watto)',
              text: "Voici l'atelier emblématique à double cône de Mos Espa, célèbre comme la boutique de Watto où travaillait Anakin Skywalker. Son architecture mêle dômes sahariens en plâtre et conduits métalliques."
            },
            en: {
              place: 'Mos Espa • Artisans Quarter',
              title: "Twin-Coned Workshop (Watto's Shop)",
              text: "This is Mos Espa's famous twin-coned workshop, known as Watto's shop where young Anakin Skywalker worked. Its design blends Saharan plaster domes with industrial metal piping."
            },
            ar: {
              place: 'موس إسبا • حي الحرفيين',
              title: 'الورشة ذات المخروطين (متجر واتو)',
              text: 'هذه هي الورشة الشهيرة ذات البرجين المخروطيين في موس إسبا، المعروفة بمتجر واتو حيث عمل أناكين سكاي ووكر، وتجمع بين القباب الصحراوية والأنابيب المعدنية.'
            }
          }
        },
        {
          angle: 0.96,
          dist: 115,
          y: 26.0,
          audioKey: 'market',
          sceneKey: 'market',
          i18n: {
            fr: {
              place: 'Mos Espa • Esplanade du Marché',
              title: 'Le Marché de Mos Espa',
              text: "C'est ici que se déroulait le célèbre marché de Mos Espa dans Star Wars, Épisode I : La Menace Fantôme (1999), où Qui-Gon Jinn, Padmé Amidala et Jar Jar Binks déambulent entre les étals animés avant de rencontrer le jeune Anakin Skywalker."
            },
            en: {
              place: 'Mos Espa • Market Plaza',
              title: 'Mos Espa Marketplace',
              text: 'This is the bustling Mos Espa marketplace featured in Star Wars: Episode I – The Phantom Menace (1999), where Qui-Gon Jinn, Padmé Amidala, and Jar Jar Binks browse the street stalls before meeting young Anakin Skywalker.'
            },
            ar: {
              place: 'موس إسبا • ساحة السوق',
              title: 'سوق موس إسبا',
              text: 'هنا دارت أحداث مشهد سوق موس إسبا الشهير في فيلم حرب النجوم: تهديد الشبح (1999)، حيث تجول كواي غون جين وبادمي أميدالا وجار جار بين الأكشاك المزدحمة قبل لقائهم بأناكين سكاي ووكر الصغير.'
            }
          }
        }
      ],
      '12': [
        {
          angle: 1.13,
          dist: 115,
          y: 25.0,
          audioKey: 'alleys',
          sceneKey: 'alleys',
          i18n: {
            fr: {
              place: 'Mos Espa • Quartiers & Ruelles',
              title: 'Les Ruelles de Mos Espa',
              text: "Flânez dans les ruelles ombragées de Mos Espa, décor de Star Wars : La Menace Fantôme (1999), où Sebulba lance son célèbre « Maclunkey ! » avant la grande course de podracers."
            },
            en: {
              place: 'Mos Espa • Alleys & Quarters',
              title: 'Mos Espa Alleys',
              text: 'Stroll through the shaded alleys of Mos Espa, featured in Star Wars: The Phantom Menace (1999), where Sebulba delivers his famous "Maclunkey!" line before the Boonta Eve Podrace.'
            },
            ar: {
              place: 'موس إسبا • الأزقة والأحياء',
              title: 'أزقة موس إسبا',
              text: 'تجوّل في أزقة موس إسبا المظللة التي ظهرت في فيلم حرب النجوم: تهديد الشبح (1999)، حيث يظهر سيبولبا في مشهده الشهير قبل سباق البودريسر.'
            }
          }
        }
      ]
    };

export const INFO_SCENE_VIDEOS = {
      arch: 'assets/videos/mos-espa-starship.mp4',
      vaporator: 'assets/videos/sequence-2.mp4',
      market: 'assets/videos/les-ruelles-mos-espa.mp4',
      alleys: 'assets/videos/sebulba-maclunkey.mp4'
    };

export const GUIDE_HUD_TEXTS = {
      fr: {
        main: "Continuez d'avancer pour découvrir Mos Espa !",
        hint: 'Cliquez sur une icône pour voir son rôle',
        boxes: [
          { tag: 'Explorer', desc: 'Naviguer dans la scène actuelle' },
          { tag: 'Scène suiv.', desc: 'Passer à la scène suivante ou précédente' },
          { tag: 'Entrer', desc: "Entrer ou sortir d'un bâtiment" }
        ]
      },
      en: {
        main: 'Keep moving forward to discover Mos Espa!',
        hint: 'Tap an icon to see what it does',
        boxes: [
          { tag: 'Explore', desc: 'Navigate within the current scene' },
          { tag: 'Next scene', desc: 'Move to the next or previous scene' },
          { tag: 'Enter', desc: 'Enter or exit a building' }
        ]
      },
      ar: {
        main: 'واصل التقدم للأمام لاكتشاف موس إسبا!',
        hint: 'اضغط على أيقونة لمعرفة وظيفتها',
        boxes: [
          { tag: 'استكشاف', desc: 'التنقل داخل المشهد الحالي' },
          { tag: 'مشهد آخر', desc: 'الانتقال إلى المشهد التالي أو السابق' },
          { tag: 'دخول', desc: 'الدخول أو الخروج من مبنى' }
        ]
      }
    };

export const PANORAMA_360_IMAGES = {
      '1': 'scene 360/mos espa bienvenue from above.webp',
      '2': 'starway_360_drive_14_day_night/starway_360_drive/day/photo360_05_mos_espa_vaporators_day.webp',
      '3': '360/Tunisia Set Guerre Stellari.webp',
      '4': 'starway_360_drive_14_day_night/starway_360_drive/day/photo360_11_mos_espa_colonnade_day.webp',
      '5': '360/Mos Eisley Starwars City On Desert Tunisia edited 360.webp',
      '6': 'scene 360/photo360 12.webp',
      '7': 'scene 360/RO.webp',
      '8': 'scene 360/arrow building day inside.webp',
      '9': 'scene 360/inside small building.webp',
      '10': 'scene 360/first building leftside day.webp',
      '11': 'scene 360/first building rightside day.webp',
      '12': 'scene 360/les ruelles de mos espa 2 day.webp',
      '13': 'scene 360/ong jmel 1 day.webp',
      '14': 'scene 360/ong jmel 2 day.webp'
    };

export const PANORAMA_360_NIGHT_IMAGES = {
      '1': 'scene 360/mos espa bienvenue from above night.webp',
      '2': 'scene 360/mos espa entrance night.webp',
      '3': '360/Tunisia Set Guerre Stellari night.webp',
      '4': 'starway_360_drive_14_day_night/starway_360_drive/night/photo360_11_mos_espa_colonnade_night.webp',
      '5': '360/Mos Eisley Starwars City On Desert Tunisia edited 360 night.webp',
      '6': 'scene 360/photo360 12 night.webp',
      '7': 'scene 360/RO NIGHT.webp',
      '8': 'scene 360/arrow building night inside.webp',
      '9': 'scene 360/inside small building night.webp',
      '10': 'scene 360/first building leftside night.webp',
      '11': 'scene 360/first building rightside night.webp',
      '12': 'scene 360/les ruelles de mos espa 2 night.webp',
      '13': 'scene 360/ong jmel 1 night.webp',
      '14': 'scene 360/ong jmel 2 night.webp'
    };
