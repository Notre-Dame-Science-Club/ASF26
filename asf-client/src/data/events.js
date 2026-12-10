/*
  All festival segments and events for Notre Dame Annual Science Festival 2026 & 36th GKC.
  This file is the single source of truth for the Events page, the home page and the FAQ counts.

  Registration itself is handled by the backend (segments / sub-segments created from the admin panel).
  The Events page links a card to its live registration by matching `name` with the sub-segment name
  (see matchKey below), so keep the names here and in the admin panel identical.
*/

export const CLASS_NOTE = 'Class as of November 2026'

export const CATEGORIES = [
  { key: 'primary', label: 'Primary', range: 'Class 1–5', classes: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'] },
  { key: 'junior', label: 'Junior', range: 'Class 6–8', classes: ['Class 6', 'Class 7', 'Class 8'] },
  { key: 'secondary', label: 'Secondary', range: 'Class 9–10', classes: ['Class 9', 'Class 10'] },
  { key: 'higher', label: 'Higher Secondary', range: 'Class 11–12', classes: ['Class 11', 'Class 12'] },
]

/*
  Some events use their own class bands (Wall Magazine and Scrapbook: Junior 6–10 and Senior 11–12).
  They are listed here so every category key has a label, a range and its classes.
  The four CATEGORIES above are the "bands" used by the filter on the Segments page; an event matches a band
  when any of its categories share a class with it (see eventInBand).
*/
const EXTRA_CATEGORIES = [
  { key: 'junior610', label: 'Junior', range: 'Class 6–10', classes: ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'] },
  { key: 'senior', label: 'Senior', range: 'Class 11–12', classes: ['Class 11', 'Class 12'] },
]
export const ALL_CATEGORIES = [...CATEGORIES, ...EXTRA_CATEGORIES]
const EXPO_CATS = ['junior', 'secondary', 'higher']
const ART_CATS = ['junior610', 'senior']

// Same normalisation the backend uses for names, so "Sci-Fi Story Writing" matches whatever the admin typed.
export const matchKey = (s) => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9 ]/g, '').replace(/ +/g, ' ').trim()

const TBA = 'To be announced'
const DRIVE_PUBLIC = 'Set sharing to "Anyone with the link can view"'
const PORTAL = 'the official submission portal'
const MATERIALS_POLICY = 'Exact dimensional and material restrictions will be published prior to the fest. Participants must bring their own construction materials, such as popsicle sticks, balsa wood, glue, cardboard, paper, and tape. Testing materials and equipment, including eggs, calibrated weights, load-testing platforms, and drop or launch rigs, will be provided by the organizers.'

const TEAM_RULE = 'All team members must be from the same school or college.'

/* ---------- shared blocks ---------- */
const EXPO = {
  team: { max: 3, scope: 'same school/college' },
  mode: 'onsite',
  rounds: 'Offline (On-Site)',
  categories: EXPO_CATS,
  bring: 'Complete working project or prototype, display board or poster, laptops, flash drives, and personal multi-plugs or extension cords, etc.',
  provided: 'Exhibition table space in designated areas, and standard power outlet access.',
  rules: [
    'Maximum 3 members per team from the same institution.',
    'Hazardous chemicals, open flames, and unsafe electrical setups are prohibited.',
    'Plagiarism or presenting commercial or pre-bought kits as original work may result in disqualification.',
  ],
  formFields: [
    { key: 'projectTitle', label: 'Project title', type: 'text', required: true },
    { key: 'projectSummary', label: 'Short summary of your project', type: 'textarea', required: false },
  ],
}

const QUIZ = {
  team: { max: 2, scope: '' },
  mode: 'onsite',
  rounds: 'Offline (On-Site), MCQ and written',
  categories: [],
  bring: 'Pens and pencils.',
  provided: 'Question and answer sheets.',
  rules: [
    'Questions are based on the syllabus above and the science related to it.',
    'The quiz has MCQ and written rounds.',
    'What to bring: Pens and pencils.',
    'What is provided: Question and answer sheets.',
    'Mobile phones, books and internet access are strictly prohibited.',
  ],
}

const ART_RULES = [
  'AI-generated artwork, video clips, or text are strictly prohibited. Entries will be monitored, and violations may result in disqualification.',
  'Any kind of NSFW, or inappropriate content will be disqualified. Participants may face permanent ban from participation in all of our events as a result.',
  'Plagiarized designs and uncredited copyrighted footage will be disqualified. Proper credit must be given to other artists and creators.',
]

/* ---------- segments ---------- */
export const SEGMENTS = [
  {
    id: 'project-expo', name: 'Project Expo', sub: 'Show what you built',
    tagline: 'Bring a complete working project or prototype and defend it in front of the judges.',
    events: [
      {
        ...EXPO, id: 'jagadish-chandra-bose', name: 'Jagadish Chandra Bose', sub: 'Biology & Chemistry',
        about: 'Based on Biology, Biochemistry, Medicine, and Chemistry. The projects may either be biological systems, or chemical experiments that address real-world problems related to life science and the environment. They may also solve problems related to the environment, or explain phenomena related to life science.',
        judging: 'Scientific accuracy, real-world application, environmental impact, innovation, and presentation quality, etc.',
      },
      {
        ...EXPO, id: 'jamal-nazrul-islam', name: 'Jamal Nazrul Islam', sub: 'Physics & Engineering',
        about: 'Based on Physics, Astronomy, and Engineering. The projects based purely on Physics may have a theoretical basis, or even a practical representation. Engineering based projects can be based on robotics, mechatronics, electrical systems, or solutions to problems in any field of Engineering.',
        judging: 'Scientific accuracy, real-world application, engineering design, practical execution, innovation, and presentation quality, etc.',
      },
      {
        ...EXPO, id: 'nikola-tesla', name: 'Nikola Tesla', sub: 'Information Technology',
        team: { max: 3, scope: 'same school/college' },
        about: 'Based on ICT, Software, Informatics, and Hardware-Software Integration. You may showcase functional applications, algorithms, or smart computing systems, demonstrating their technical skills and ideas. Similarly, you can present electrical systems based on Information Technology, and Computer Science.',
        judging: 'Technical functionality, algorithmic efficiency, usability, innovation, and presentation quality, etc.',
      },
    ],
  },

  {
    id: 'art-and-design', name: 'Art and Design', sub: 'Make science look good',
    tagline: 'Wall magazines, scrapbooks, posters, films and memes. Handcrafted, original and scientifically accurate.',
    events: [
      {
        id: 'wall-magazine', name: 'Wall Magazine', sub: '',
        team: { max: 2, scope: 'same school/college' }, mode: 'onsite', rounds: 'Offline (On-Site)', categories: ART_CATS,
        about: 'Design and present a handcrafted, science-themed wall magazine. Entries should combine informative content with creative layouts, illustrations, and visual elements to make scientific topics interesting, easy and fun to understand.',
        bring: 'Completed wall magazine, mounting tape or pins, and display accessories, etc.',
        provided: 'Display wall or table/bench space.',
        judging: 'Visual appeal, layout creativity, informative clarity, scientific accuracy, and handcrafted quality, etc.',
        rules: ART_RULES,
        formFields: [{ key: 'topic', label: 'Topic of your wall magazine', type: 'text', required: false }],
      },
      {
        id: 'scrapbook', name: 'Scrapbook', sub: '',
        team: { max: 2, scope: 'same school/college' }, mode: 'onsite', rounds: 'Offline (On-Site)', categories: ART_CATS,
        about: 'Create a multi-page, science-themed scrapbook using text, diagrams, photographs, and other creative materials. The scrapbook should present its chosen topic in an engaging and well-organized way.',
        bring: 'Completed physical scrapbook.',
        provided: 'Judging table space.',
        judging: 'Organization, visual presentation, inclusion of accurate diagrams/text, scientific accuracy, and overall creativity, etc.',
        rules: ART_RULES,
        formFields: [{ key: 'topic', label: 'Topic of your scrapbook', type: 'text', required: false }],
      },
      {
        id: 'digital-poster-design', name: 'Digital Poster Design', sub: '',
        team: { solo: true }, mode: 'online', rounds: 'Online Submission, single round (judged remotely)', categories: [],
        about: 'Design a digital poster that talks about a scientific concept or a given theme through a single canvas. The focus is on presenting ideas clearly through thoughtful use of typography, colours, and visual elements.',
        language: 'Bangla or English',
        submit: 'portal',
        submission: [
          'The most preferable method is uploading your submission directly to our official submission portal.',
          `Alternatively, upload both the high-resolution poster (JPG/PNG/PDF) and its editable source file (PSD/AI/EPS or equivalent) to Google Drive. ${DRIVE_PUBLIC} and submit the link through ${PORTAL}.`,
        ],
        deadline: TBA,
        judging: 'Scientific accuracy, typography, color scheme, visual composition, and thematic relevance, etc.',
        rules: ART_RULES,
      },
      {
        id: 'sci-lens', name: 'Sci-Lens', sub: 'Documentary & Videography',
        team: { max: 2, scope: 'same school/college' }, mode: 'online', rounds: 'Online Submission, single round (judged remotely)', categories: [],
        about: 'Produce a short science-themed documentary or narrative film based on a scientific phenomenon, experiment, or real-world problem. The goal is to present an interesting story while maintaining scientific accuracy and originality.',
        submit: 'portal',
        submission: [`Upload your completed documentary or film to Google Drive. ${DRIVE_PUBLIC} and submit the link through ${PORTAL}.`],
        deadline: TBA,
        judging: 'Storytelling and narrative structure, scientific accuracy, cinematography, sound and editing quality, and originality, etc.',
        rules: ART_RULES,
      },
      {
        id: 'sci-memes', name: 'Sci-Memes', sub: '', places: 1,
        team: { solo: true }, mode: 'online', rounds: 'Online Submission, single round (judged remotely)', categories: [],
        about: 'Create original science-based memes that combine accurate scientific concepts with humour. Entries should be creative, easy to understand, and entertaining while keeping the scientific information correct.',
        submit: 'facebook',
        submission: ['Post your meme along with the relevant participation information and our hashtag in the official NDSC public Facebook group. Your submission will be approved by us as long as it meets the criteria.'],
        deadline: TBA,
        judging: 'The meme post with the highest amount of engagement will be declared winner, as long as it meets the other criteria such as appropriateness, scientific accuracy, and originality. NSFW content, or anything controversial related to religion, race, gender, politics, etc. will be automatically disqualified.',
        rules: ART_RULES,
      },
    ],
  },

  {
    id: 'scholar-hunt', name: 'Scholar Hunt', sub: 'Think, write, speak, solve',
    tagline: 'Olympiad, research, writing, speaking, quizzes and debate. The segment for sharp minds.',
    events: [
      {
        id: 'fr-timm-memorial-science-olympiad', name: 'Fr. Timm Memorial Science Olympiad', sub: '',
        team: { solo: true }, mode: 'onsite', rounds: 'Offline (On-Site)',
        about: 'A science olympiad covering General Science, Physics, Chemistry, Mathematics, and Biology and Life Sciences. The competition will contain a written round focused on analytical thinking and problem-solving. Problems will be based on syllabus related to NCTB books of respective classes, as well as standard questions appearing on major national-level Olympiads of Bangladesh. The top selected participants (Higher Secondary only) advance to a second round featuring live, head-to-head problem-solving on the board. Sort of like the MIT Integration Bee.',
        notice: 'Fr. Timm has five subject tracks. Each track is its own registration with its own categories. If your class fits more than one track, you can register for all of them.',
        language: 'Bangla and English',
        tracks: [
          { name: 'General Science', cats: ['primary', 'junior'], note: 'Question format: MCQ and written. Calculators are not permitted.' },
          { name: 'Physics', cats: ['secondary', 'higher'], note: 'Question format: Written.' },
          { name: 'Chemistry', cats: ['secondary', 'higher'], note: 'Question format: Written.' },
          { name: 'Mathematics', cats: ['secondary', 'higher'], note: 'Question format: Written.' },
          { name: 'Biology and Life Sciences', cats: ['secondary', 'higher'], note: 'Question format: Written.' },
        ],
        places: 2,
        bring: 'Pens, pencils, and a non-programmable scientific calculator (for Secondary and Higher Secondary categories only), etc.',
        prohibited: 'Calculators are prohibited for Primary and Junior categories. Geometry tools such as rulers, compasses, protractors, dividers, and set squares are also prohibited. Other electronic devices are not permitted.',
        provided: 'Question papers, answer sheets, and rough sheets, etc.',
        judging: 'Accuracy of answers, problem-solving ability, analytical thinking, and performance in live rounds.',
      },
      {
        id: 'theorem-vault', name: 'Theorem Vault', sub: 'Scientific Research Articles', places: 1,
        team: { max: 2, scope: 'same school/college' }, mode: 'online', rounds: 'Online Submission, single round (judged remotely)', categories: [],
        about: 'Submit an original scientific research article, or formal research proposal on a STEM topic of your choice. Entries do not have to necessarily be peer-reviewed, approved, or indexed by any organization. As they are only high-school level research, case studies following standard research paper structure will suffice! Selected teams’ work may also be posted through our official social media pages, if the participants want to.',
        language: 'Bangla or English',
        submit: 'portal',
        submission: [`After registering, upload the formatted research manuscript in PDF format to Google Drive. ${DRIVE_PUBLIC} and submit the link through ${PORTAL}.`],
        deadline: TBA,
        judging: 'Rigor, analytical soundness, originality, structure, and practical potential, etc. Most importantly, originality!',
        rules: [
          'AI-written text and plagiarized data are prohibited and may result in disqualification.',
          'Note that it is only a high-school level competition. Case studies with standard research paper structure suffice. We will reward those that bring more originality, and have actual basis, rather than copied, or AI generated slop!',
        ],
      },
      {
        id: 'sci-fi-story-writing', name: 'Sci-Fi Story Writing', sub: '',
        team: { solo: true }, mode: 'onsite', rounds: 'Offline (On-Site), single timed writing round', categories: [],
        about: 'Write an original science fiction short story based on a prompt or excerpt provided on the spot. The prompt may contain images or text. There is no strict word limit, whatever you fit within the page, under the given time is sufficient. In fact, quality is more important than the quantity of writing! Stories should bring together scientific ideas and imagination while maintaining an engaging narrative.',
        language: 'English (prompt and writing)',
        bring: 'Pens.',
        provided: 'Question and writing paper.',
        judging: 'Creative storytelling, integration of scientific concepts, narrative flow, and prompt relevance, etc. Unlike Bangla literature in board exams, the quantity is completely irrelevant! Grammar and language accuracy may be considered as a secondary criterion, although the writing should definitely be clear enough to be read, and have minimum grammatical soundness to begin with.',
      },
      {
        id: 'science-extempore-speech', name: 'Science Extempore Speech', sub: '',
        team: { solo: true }, mode: 'onsite', rounds: 'Offline (On-Site), single live round', categories: [],
        about: 'Participants get a scientific topic on the spot and a short time to prepare before delivering their speech. They may explain scientific concepts, present arguments, or share their perspectives on the given topic.',
        language: 'Bangla or English',
        bring: 'Nothing. Mobile phones, books, and internet access are strictly prohibited during preparation.',
        provided: 'Topic slip, preparation paper, etc.',
        judging: 'Clarity of speech, depth of scientific knowledge, presentation style, etc.',
      },
      {
        id: 'sci-pitch', name: 'Sci-Pitch', sub: 'Scientific Idea/Concept Presentation',
        team: { max: 2, scope: '' }, mode: 'onsite', rounds: 'Offline (On-Site), single live slide presentation followed by judges’ Q&A', categories: [],
        about: 'Teams present an original scientific concept, technological solution, or theoretical framework through a slide presentation. Participants must explain their ideas clearly and respond to questions from the judges.',
        language: 'Bangla or English',
        bring: 'Your own laptop, charger, HDMI/VGA adapter, and a flash drive backup.',
        provided: 'Projector and screen.',
        judging: 'Scientific novelty, clarity of presentation, slide design, feasibility, and response to judges’ questions.',
        formFields: [{ key: 'topic', label: 'Title of your idea', type: 'text', required: true }],
      },
      {
        id: 'paradox-forum', name: 'Paradox Forum', sub: 'Science-Based Debate',
        team: { exact: 3 }, mode: 'onsite', rounds: 'Offline (On-Site), multiple knockout rounds', categories: [],
        reg: 'invite',
        about: 'A team-based debate competition focusing on scientific dilemmas, emerging technologies, bioethics, unproven hypotheses, and unexplained scientific phenomena. Teams compete in multiple knockout rounds, presenting arguments and defending their positions through logical reasoning and scientific understanding.',
        notice: 'Teams are formed with selected members of debating teams from certain schools and colleges. Application is not open for everyone, so there is no web registration for this event.',
        bring: 'Pens and notebooks. Electronic devices and internet access are prohibited during preparation and debate rounds, etc.',
        provided: 'Debate motion, preparation room, and timekeeping, etc.',
        judging: 'Logical reasoning, scientific evidence, rebuttal skill, team coordination, and persuasive delivery, etc. Judged by the designated Adjudicators.',
      },
      {
        id: 'de-sci-pher', name: 'de-Sci-pher', sub: 'Science Crossword Puzzle',
        team: { solo: true }, mode: 'onsite', rounds: 'Offline (On-Site)', categories: [],
        about: 'A timed crossword competition built around scientific terminology, discoveries, inventions, and the history of science. Participants solve the clues using their knowledge of science and scientific developments.',
        language: 'English (questions)',
        bring: 'Pens or pencils. Phones and calculators are not permitted.',
        provided: 'Crossword grid and clue sheet.',
        judging: 'Number of correct clue entries.',
      },
      {
        ...QUIZ, id: 'sci-nime-quiz', name: 'Sci-Nime Quiz', sub: 'Anime/Manga Based', places: 2,
        about: 'Step into the science fiction worlds of anime and manga. This quiz tests how closely you know the story and how well you understand the science and ideas behind it, through MCQ and written questions.',
        syllabus: [
          'Orb: On the Movements of the Earth (Chi: Chikyū no Undō ni Tsuite), 2024',
          'Parasyte -the maxim- (Kiseijuu: Sei no Kakuritsu), 2014',
          'Planetes, 2003',
          'Texhnolyze, 2003',
        ],
      },
      {
        ...QUIZ, id: 'sci-tome-quiz', name: 'Sci-Tome Quiz', sub: 'Book Based', places: 2,
        about: 'Made for readers who love classic and modern science fiction literature. Show your grasp of the book’s story, characters and scientific ideas through MCQ and written questions.',
        syllabus: ['Hyperion by Dan Simmons, 1989', '1984 by George Orwell, 1949', 'Dune by Frank Herbert, 1965'],
      },
      {
        ...QUIZ, id: 'sci-flick-quiz', name: 'Sci-Flick Quiz', sub: 'Live-Action Movie/Series Based', places: 2,
        about: 'For fans of films and television/OTT series with a love of science. Test your knowledge of the story on screen and the real science behind it through MCQ and written questions.',
        syllabus: ['Breaking Bad, 2008', 'Edge of Tomorrow, 2014', 'Project Hail Mary, 2026'],
      },
    ],
  },

  {
    id: 'seconds-to-beat', name: 'Seconds to Beat', sub: '',
    tagline: '43 quintillion possibilities, only one solution.',
    events: [
      {
        id: 'rubiks-cube-solving', name: 'Rubik’s Cube Solving', sub: '',
        team: { solo: true }, mode: 'onsite', rounds: 'Offline (On-Site), single round', categories: [],
        about: '43 quintillion possibilities, only one solution. Race the clock and your rivals to solve the 3×3×3 in the fastest time possible. Every turn counts.',
        provided: 'The Rubik’s cube and all required equipment.',
        judging: 'Fastest solving time.',
        rules: [
          'Solo participation.',
          'Solve the 3×3×3 cube in the fastest time possible.',
          'Any unfair means or outside help leads to disqualification.',
        ],
      },
    ],
  },

  {
    id: 'sci-venture', name: 'Sci Venture', sub: '',
    tagline: 'Challenge your mind and be part of this unique special segment!',
    events: [
      {
        id: 'hunt-the-hidden', name: 'Hunt the Hidden', sub: '',
        team: { exact: 2, scope: 'same school/college' }, mode: 'onsite', rounds: 'Offline (On-Site), two rounds: Preliminary and Final', categories: [],
        fee: 100, feePer: 'head', sameGender: true, prize: 'money',
        about: 'Intriguing puzzles, paradoxes and logical problems designed to test your creativity, critical thinking and problem-solving skills. Teams of two solve their way through a written preliminary round and then race through the final hunt, following clues to find hidden items. Challenge your mind and be part of this unique special segment!',
        stages: [
          { name: 'Preliminary round', text: 'A team round. Both members work together and write their answers on a single answer sheet.' },
          { name: 'Final round', text: 'The main Hunt the Hidden. Follow the clues you are given to search for and find the hidden items.' },
        ],
        prohibited: 'Mobile phones, books and internet access are strictly prohibited.',
        rules: [
          'Team participation, on-site. Each team has exactly 2 members.',
          'Both members must be from the same school or college.',
          'Both members must be of the same gender.',
          'Registration fee is 100 BDT per person, so 200 BDT per team.',
          'The preliminary round is answered on one answer sheet. The final is a clue-based hunt for hidden items.',
          'Any unfair means or outside help leads to disqualification.',
        ],
      },
    ],
  },

  {
    id: 'tech-con', name: 'Tech-Con', sub: 'Build it, code it, race it',
    tagline: 'Robots and websites. Bring your own machine and let it run.',
    events: [
      {
        id: 'robo-soccer', name: 'Robo Soccer', sub: '', places: 2,
        team: { max: 3, scope: 'same school/college' }, mode: 'onsite', rounds: 'Offline (On-Site), knockout arena tournament', categories: [],
        about: 'Build and program a robot to compete against another robot in a soccer arena. The objective is to control the ball and score goals against the opposing team within the given match time.',
        bring: 'Your own wired or wireless robot, controller, spare batteries, and repair tools.',
        provided: 'Soccer arena, match ball, and charging points.',
        judging: 'Number of goals scored per match. Organizers are not responsible for hardware damage caused during collisions.',
      },
      {
        id: 'line-following-robot', name: 'Line Following Robot (LFR)', sub: '', places: 2,
        team: { max: 3, scope: 'same school/college' }, mode: 'onsite', rounds: 'Offline (On-Site), timed track trials consisting of qualifiers and a final track', categories: [],
        about: 'Build and program an autonomous robot that can follow a designated track from start to finish. The course includes curves, sharp turns, intersections, and gaps, testing the robot’s speed, accuracy, and ability to stay on track.',
        bring: 'Your own autonomous robot, calibrated sensors, batteries, and a laptop for on-site code or PID tuning.',
        provided: 'Official competition track and calibration zone.',
        judging: 'Fastest track completion time with the fewest track deviations and restarts.',
      },
      {
        id: 'webpage-design', name: 'Webpage Design', sub: '', places: 2,
        team: { max: 2, scope: '' }, mode: 'online', rounds: 'Online Submission, single round (judged remotely)', categories: [],
        about: 'Design and develop a functional, responsive website based on a given scientific or event-related theme. Participants must host their websites online and submit the live link, source code repository, and a short video walkthrough for evaluation.',
        submit: 'portal',
        submission: [`Host your website using GitHub Pages, Vercel, Netlify, or any other suitable hosting service. Submit the live website URL, source code repository link, and a short video walkthrough through ${PORTAL}.`],
        multiLink: ['Live website URL', 'Source code repository link', 'Video walkthrough link'],
        deadline: TBA,
        judging: 'UI/UX design, responsiveness across mobile and desktop devices, clean code architecture, creativity, and relevance to the theme.',
        rules: ['AI-generated code and design are prohibited.'],
      },
    ],
  },

  {
    id: 'engineering-atelier', name: 'Engineering Atelier', sub: 'Design it, build it, break it',
    tagline: 'Blueprints, bridges, egg capsules and 3D design. Real materials, real load tests.',
    events: [
      {
        id: 'techne-blueprint', name: 'Techne Blueprint', sub: 'Conceptual Art',
        team: { solo: true }, mode: 'onsite', rounds: 'Offline (On-Site), single timed drawing round', categories: [],
        about: 'Illustrate an engineering concept, futuristic machine, or technical blueprint based on a prompt provided on the spot. The drawing should communicate the idea through clear technical details and thoughtful design.',
        bring: 'Pencils, technical pens, erasers, rulers, compasses, and other geometry tools. Colour pencils may be used, but fluid paints, brushes, and other messy colouring materials are prohibited. Colouring is optional.',
        provided: 'Drawing paper and prompt.',
        judging: 'Engineering logic and feasibility, technical detail, originality, and artistic clarity.',
      },
      {
        id: 'columna-pontis', name: 'Columna Pontis', sub: 'Truss Building Challenge',
        team: { max: 3, scope: '' }, mode: 'onsite', rounds: 'Offline (On-Site), inspection and live load-testing round', categories: [],
        policy: MATERIALS_POLICY,
        places: 2,
        about: 'Design and construct a model bridge within specified limits for span, width, and weight. The completed structure is tested using a load-testing setup to determine how much weight it can support in relation to its own weight.',
        bring: 'A pre-built bridge or permitted construction materials, depending on the published guidelines.',
        provided: 'Span testing rig and calibrated weights.',
        judging: 'Strength-to-weight ratio, calculated by dividing the maximum load supported before structural failure by the bridge’s own weight.',
      },
      {
        id: 'ovum-scutum', name: 'Ovum Scutum', sub: 'Egg-Drop Challenge',
        team: { max: 3, scope: '' }, mode: 'onsite', rounds: 'Offline (On-Site), progressive-height drop rounds', categories: [],
        policy: MATERIALS_POLICY,
        places: 2,
        about: 'Design and build a lightweight protective capsule to keep a raw egg intact when dropped from increasing heights onto a hard surface. The challenge tests creativity, structural design, and the ability to absorb impact while keeping the egg safe.',
        bring: 'Permitted shock-absorbing and structural materials according to the published rules.',
        provided: 'Raw egg, inspected and sealed inside the device immediately before the drop, and target landing platform.',
        judging: 'Egg survival without cracks at the maximum drop height, capsule weight, and landing accuracy near the target centre.',
      },
      {
        id: 'volumetria', name: 'Volumetria', sub: '3D Engineering Design', places: 2,
        team: { max: 2, scope: '' }, mode: 'online', rounds: 'Online Submission, single round (judged remotely)', categories: [],
        about: 'Create a detailed 3D mechanical assembly or scientific and engineering model using CAD software or Blender, based on a given prompt and set of constraints. Entries are evaluated on modelling accuracy, technical complexity, design quality, and creativity.',
        submit: 'portal',
        submission: [`Upload your native project files (.blend, .step, .f3d, .sldprt, or equivalent) along with high-resolution renders from multiple angles or a turntable video to Google Drive. ${DRIVE_PUBLIC} and submit the link through ${PORTAL}.`],
        deadline: TBA,
        judging: 'Geometric precision, adherence to constraints, modelling complexity, rendering quality, and engineering creativity.',
        rules: ['AI-generated 3D meshes and assets are strictly prohibited and may result in disqualification.'],
      },
    ],
  },

  {
    id: 'public-event', name: 'Public Event', sub: 'Open to all',
    tagline: 'An open quiz for registered participants and festival visitors.',
    events: [
      {
        id: 'public-quiz', name: 'Public Quiz', sub: '',
        team: { solo: true, open: true }, mode: 'onsite', rounds: 'On-Site live stage and real-time web portal', categories: [],
        reg: 'onspot',
        about: 'An open quiz competition for literally everyone! Questions appear live on the main stage screen, and participants submit their answers through a web portal using a QR code or link before the countdown ends. The quiz may also take place during the final ceremony.',
        notice: 'Open to all registered participants and festival visitors. Registration will be on-spot, so there is nothing to register for here in advance.',
        bring: 'Smartphone with an active internet connection.',
        provided: 'Live stage screen and web portal access.',
        judging: 'Accuracy of submitted answers and response speed on the web portal.',
        rules: [
          'Solo participation. Open to all registered participants and festival visitors.',
          'Answers must be submitted through the web portal before the countdown ends.',
          'One entry per person. Outside help or searching for answers leads to disqualification.',
        ],
      },
    ],
  },

  {
    id: '36th-gkc', name: '36th GKC', sub: 'General Knowledge Competition',
    tagline: '',
    events: [
      {
        id: 'gkc-team-based-quiz', name: 'Team Based Quiz', sub: '',
        team: { min: 2, max: 3, scope: '' }, mode: 'onsite', rounds: 'Offline (On-Site), double round with elimination', categories: [],
        about: 'Teams collaborate to answer a wide range of general knowledge questions in a structured competitive format, progressing through elimination rounds.',
        prohibited: 'Mobile phones, books and internet access are strictly prohibited.',
        rules: [
          'Group participation, on-site. Teams of minimum 2 and maximum 3 members.',
          'Teams progress through elimination rounds.',
        ],
      },
      {
        id: 'gkc-solo-quiz', name: 'Solo Quiz', sub: '',
        team: { solo: true }, mode: 'onsite', rounds: 'Offline (On-Site), single round', categories: [],
        about: 'Individual participants compete in a general knowledge quiz spanning science, history, current affairs and more. It tests the breadth of your knowledge and your quick recall.',
        prohibited: 'Mobile phones, books and internet access are strictly prohibited.',
        rules: ['Solo participation, on-site.'],
      },
      {
        id: 'gkc-old-school-quiz', name: 'Old School Quiz', sub: '',
        team: { solo: true }, mode: 'online', rounds: 'Online, single round', categories: [],
        about: 'A nostalgic quiz format drawing on classic general knowledge traditions. Questions span timeless topics with a traditional competitive quiz structure.',
        notice: 'Open to alumni from previous Notre Dame College teams and the broader quizzing circuit.',
        prohibited: 'Mobile phones, books and internet access are strictly prohibited.',
        rules: [
          'Solo participation, online.',
          'Open to alumni from Notre Dame College and the broader quizzing circuit.',
        ],
      },
    ],
  },
]

// Fill in defaults so every event has the same shape.
for (const s of SEGMENTS) for (const e of s.events) {
  e.segmentId = s.id
  e.segmentName = s.name
  e.reg = e.reg || 'web'
  e.rules = e.rules || []
  e.categories = e.categories || []
  if (e.tracks) e.categories = ALL_CATEGORIES.map((c) => c.key).filter((k) => e.tracks.some((t) => t.cats.includes(k)))  // union of the tracks
  if (!e.team.solo) {   // every team event: members must come from the same school or college
    e.team = { ...e.team, scope: 'same school/college' }
    e.rules = [TEAM_RULE, ...e.rules.filter((r) => !/same (institution|school)/i.test(r))]
  }
  e.places = e.places || 3      // how many places get a prize: 1, 2 or 3. One crest goes to each winning team.
  for (const t of e.tracks || []) t.regName = `Fr. Timm: ${t.name}`  // the name of this track's sub-segment in the admin panel
  e.fee = e.fee ?? 0            // registration fee in BDT. Only Hunt the Hidden has one for now (feePer: 'head' means per person).
  e.prize = e.prize || 'crest'  // 'crest' = crests or medals, 'money' = prize money
}

export const ALL_EVENTS = SEGMENTS.flatMap((s) => s.events)
export const ONLINE_COUNT = ALL_EVENTS.filter((e) => e.mode === 'online').length

export function teamLabel(t) {
  if (t.solo) return t.open ? 'Solo · open to all' : 'Solo'
  if (t.exact) return `Team of ${t.exact}`
  return t.min ? `Group · ${t.min} to ${t.max}` : `Group · up to ${t.max}`
}
export const teamSizeText = (t) => {
  if (t.solo) return ''
  if (t.min && t.max) return `. Teams of ${t.min} to ${t.max} members${t.scope ? ` from the ${t.scope}` : ''}.`
  if (t.scope) return `. Maximum ${t.max} members per team from the ${t.scope}.`
  if (t.max) return `. Maximum ${t.max} members per team.`
  if (t.exact) return `. ${t.exact} members per team${t.scope ? `, from the ${t.scope}` : ''}.`
  return ''
}

/* One logo per segment. Drop the file in public/img/segments/ using the name below. */
export const segmentLogo = (id) => `/img/segments/${id}.png`
export const feeLabel = (n, e) => {
  if (!(n > 0)) return 'Free'
  if (e?.feePer === 'head') return `${n} BDT per person (${n * (e.team.exact || e.team.max || 1)} BDT per team)`
  return `${n} BDT`
}
const PLACES = { 1: '1st place', 2: '1st and 2nd place', 3: '1st, 2nd and 3rd place' }
export function prizeLabel(e) {
  const where = e.tracks ? ' in each track' : e.categories.length > 1 ? ' in each category' : ''
  const places = `${PLACES[e.places] || PLACES[3]}${where}`
  if (e.prize === 'money') return `Prize money for the ${places}`
  return `One crest per ${e.team.solo ? 'winner' : 'winning team'} for the ${places}`
}

// Does this event take part in a filter band (Primary, Junior, Secondary, Higher Secondary)? No class limit means every band.
export function eventInBand(e, bandKey) {
  if (!e.categories.length) return true
  const band = CATEGORIES.find((c) => c.key === bandKey)
  return ALL_CATEGORIES.some((c) => e.categories.includes(c.key) && c.classes.some((x) => band.classes.includes(x)))
}

// Finds the event for a backend sub-segment name. A Fr. Timm track ("Fr. Timm: Physics") gives its parent event.
export const findEventByName = (name) => ALL_EVENTS.find((e) => matchKey(e.name) === matchKey(name) || (e.tracks || []).some((t) => matchKey(t.regName) === matchKey(name)))
export const modeLabel = (m) => (m === 'online' ? 'Online' : 'On-site')
