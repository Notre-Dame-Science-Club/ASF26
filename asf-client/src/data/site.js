export const CLUB = {
  name: 'Notre Dame Science Club',
  short: 'NDSC',
  title: 'Annual Science Festival',
  founded: 1955,
  motto: 'Science in the service of man',
  college: 'Notre Dame College, Dhaka',
  copyright: 'Notre Dame Science Club, Dhaka. All rights reserved © 2026',
  logo: '/img/logo-white.png',
  maps: 'https://www.google.com/maps/search/?api=1&query=Notre+Dame+College+Dhaka',
  phone: '',
  facebook: '',
  instagram: '',
}

export const FEST = { date: '', venue: '', fee: '', payNumber: '' }
export const tba = (v) => v || 'To be announced'

export const NAV = [
  { to: '/story', label: 'Story' },
  { to: '/events', label: 'Events' },
  { to: '/how-to-join', label: 'How to join' },
  { to: '/rules', label: 'Rules' },
  { to: '/faq', label: 'FAQ' },
]

/* Segments and events. Content comes from segment_details_ndsc_annual_fest_2026.docx.
   - segment.details apply to every event in that segment.
   - Each detail is { label, text } or { label, list, ordered }.
   - A detail with `tracks` holds sub-sections (the Olympiad tracks, the three quizzes).
   `events` is the plain list of event names that Home and Register read. */
const SEGMENT_DATA = [
  {
    id: 'project-expo',
    name: 'Project Expo',
    details: [
      { label: 'Mode & Rounds', text: 'Offline (On-Site)' },
      { label: 'What you may bring', text: 'Complete working project or prototype, display board or poster, laptops, flash drives, and personal multi-plugs or extension cords, etc.' },
      { label: 'What may be provided', text: 'Exhibition tablel space in designated areas, and standard power outlet access.' },
      { label: 'Rules', list: [
          'Maximum 3 members per team from the same institution.',
          'Hazardous chemicals, open flames, and unsafe electrical setups are prohibited.',
          'Plagiarism or presenting commercial or pre-bought kits as original work may result in disqualification.',
        ], ordered: true },
    ],
    items: [
      {
        name: 'Jagadish Chandra Bose',
        subtitle: 'Biology & Chemistry',
        details: [
          { label: 'Description', text: 'Based on Biology, Biochemistry, Medicine, and Chemistry. The projects may either be biological systems, or chemical experiments that address real-world problems related to life science and the environment. They may also solve problems related to the environment, or explain phenomena related to life science.' },
          { label: 'Categories', list: [
              'Primary: 1–5',
              'Junior: 6–8',
              'Secondary: 9–10',
              'Higher Secondary: 11–12',
            ] },
          { label: 'Participation', text: 'Group (Maximum 3 members per team from the same school/college).' },
          { label: 'Judging Criteria', text: 'Scientific accuracy, real-world application, environmental impact, innovation, and presentation quality, etc.' },
        ],
      },
      {
        name: 'Jamal Nazrul Islam',
        subtitle: 'Physics & Engineering',
        details: [
          { label: 'Description', text: 'Based on Physics, Astronomy, and Engineering. The projects based purely on Physics may be have theoretical basis, or even practical representation. Engineering based projects can be based on robotics, mechatronics, electrical systems, or solutions to problems in any field of Engineering.' },
          { label: 'Categories (as of current class)', list: [
              'Primary: 1–5',
              'Junior: 6–8',
              'Secondary: 9–10',
              'Higher Secondary: 11–12',
            ] },
          { label: 'Participation', text: 'Group (Maximum 3 members per team from the same school/college).' },
          { label: 'Judging Criteria', text: 'Scientific accuracy, real-world application, engineering design, practical execution, innovation, and presentation quality, etc.' },
        ],
      },
      {
        name: 'Nikola Tesla',
        subtitle: 'Information Technology',
        details: [
          { label: 'Description', text: 'Based on ICT, Software, Informatics, and Hardware-Software Integration. You may showcase functional applications, algorithms, or smart computing systems, demonstrating their technical skills and ideas. Similarly, you can present electrical systems based on Information Technology, and Computer Science.' },
          { label: 'Categories (as of current class)', list: [
              'Primary: 1–5',
              'Junior: 6–8',
              'Secondary: 9–10',
              'Higher Secondary: 11–12',
            ] },
          { label: 'Participation', text: 'Group (Maximum 3 participants from the same school/college).' },
          { label: 'Judging Criteria', text: 'Technical functionality, algorithmic efficiency, usability, innovation, and presentation quality, etc.' },
        ],
      },
    ],
  },
  {
    id: 'art-and-design',
    name: 'Art and Design',
    details: [
      { label: 'Rules (Art and Design)', list: [
          'AI-generated artwork, video clips, or text are strictly prohibited. Entries will be monitored, and violations may result in disqualification.',
          'Any kind of NSFW, or inappropriate content will be disqualified. Participants may face permanent ban from participation in all of our events as a result.',
          'Plagiarized designs and uncredited copyrighted footage will be disqualified. Proper credit must be given to other artists and creators.',
        ], ordered: true },
    ],
    items: [
      {
        name: 'Wall Magazine',
        details: [
          { label: 'Description', text: 'Design and present a handcrafted, science-themed wall magazine. Entries should combine informative content with creative layouts, illustrations, and visual elements to make scientific topics interesting, easy and fun to understand.' },
          { label: 'Categories (as of current class)', list: [
              'Primary: 1–5',
              'Junior: 6–8',
              'Secondary: 9–10',
              'Higher Secondary: 11–12',
            ] },
          { label: 'Participation', text: 'Group (Maximum 2 participants from the same school/college).' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site)' },
          { label: 'What you may bring', text: 'Completed wall magazine, mounting tape or pins, and display accessories, etc.' },
          { label: 'What may be provided', text: 'Display wall or table/bench space.' },
          { label: 'Judging Criteria', text: 'Visual appeal, layout creativity, informative clarity, scientific accuracy, and handcrafted quality, etc.' },
        ],
      },
      {
        name: 'Scrapbook',
        details: [
          { label: 'Description', text: 'Create a multi-page, science-themed scrapbook using text, diagrams, photographs, and other creative materials. The scrapbook should present its chosen topic in an engaging and well-organized way.' },
          { label: 'Categories (as of current class)', list: [
              'Primary: 1–5',
              'Junior: 6–8',
              'Secondary: 9–10',
              'Higher Secondary: 11–12',
            ] },
          { label: 'Participation', text: 'Group (Maximum 2 participants from the same school/college).' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site)' },
          { label: 'What you may bring', text: 'Completed physical scrapbook.' },
          { label: 'What may be provided', text: 'Judging table space.' },
          { label: 'Judging Criteria', text: 'Organization, visual presentation, inclusion of accurate diagrams/text, scientific accuracy, and overall creativity, etc.' },
        ],
      },
      {
        name: 'Digital Poster Design',
        details: [
          { label: 'Description', text: 'Design a digital poster that talks about a scientific concept or a given theme through a single canvas. The focus is on presenting ideas clearly through thoughtful use of typography, colours, and visual elements.' },
          { label: 'Participation', text: 'Solo.' },
          { label: 'Mode & Rounds', text: 'Online Submission, single round (judged remotely).' },
          { label: 'Text language', text: 'Bangla or English' },
          { label: 'Submission Process', text: 'The most preferable method is uploading your submission directly to our official submission portal. Alternatively, you can upload both the high-resolution poster (JPG/PNG/PDF) and its editable source file (PSD/AI/EPS or equivalent) to Google Drive. Set sharing to "Anyone with the link can view" and submit the link through the official submission portal.' },
          { label: 'Submission Deadline', text: 'To be announced.' },
          { label: 'Judging Criteria', text: 'Scientific accuracy, typography, color scheme, visual composition, and thematic relevance, etc.' },
        ],
      },
      {
        name: 'Sci-Lens',
        subtitle: 'Documentary & Videography',
        details: [
          { label: 'Description', text: 'Produce a short science-themed documentary or narrative film based on a scientific phenomenon, experiment, or real-world problem. The goal is to present an interesting story while maintaining scientific accuracy and originality.' },
          { label: 'Participation', text: 'Group (Maximum 2 participants from the same school/college).' },
          { label: 'Mode & Rounds', text: 'Online Submission, single round (judged remotely).' },
          { label: 'Submission Process', text: 'Upload your completed documentary or film to Google Drive, set sharing to "Anyone with the link can view", and submit the link through the official submission portal.' },
          { label: 'Submission Deadline', text: 'To be announced.' },
          { label: 'Judging Criteria', text: 'Storytelling and narrative structure, scientific accuracy, cinematography, sound and editing quality, and originality, etc.' },
        ],
      },
      {
        name: 'Sci-Memes',
        details: [
          { label: 'Description', text: 'Create original science-based memes that combine accurate scientific concepts with humour. Entries should be creative, easy to understand, and entertaining while keeping the scientific information correct.' },
          { label: 'Participation', text: 'Solo.' },
          { label: 'Mode & Rounds', text: 'Online Submission, single round (Judged remotely).' },
          { label: 'Submission Process', text: 'Upload your meme along relevant participation information, and our hashtag in the official NDSC public facebook group. Your submission will be approved by us as long as it meets the criterias.' },
          { label: 'Submission Deadline', text: 'To be announced.' },
          { label: 'Judging Criteria', text: 'The meme post with highest amount of engagement will be declared winner, as long as it meets other criterias such as appropriateness, scientific accuracy, and originality. NSFW content, or anything controversial related to religion, race, gender, politics, etc. will be automatically disqualified.' },
        ],
      },
    ],
  },
  {
    id: 'scholar-hunt',
    name: 'Scholar Hunt',
    items: [
      {
        name: 'Fr. Timm Memorial Science Olympiad',
        details: [
          { label: 'Description', text: 'A science olympiad covering General Science, Physics, Chemistry, Mathematics, and Biology and Life Sciences. The competition will contain a written round focused on analytical thinking and problem-solving. Problems will be based on syllabus related to NCTB books of respective classes, as well as standard question appearing on major National-level Olympiads of Bangladesh. The top selected participants (Higher Secondary only) advance to a second round featuring live, head-to-head problem-solving on the board. Sort of like MIT Integration Bee.' },
          { label: 'Participation', text: 'Solo.' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site)' },
          { label: 'Question language', text: 'Bangla and English' },
          { label: 'Tracks and Categories', tracks: [
              { name: 'General Science', details: [
                { list: [
                    'Eligible categories: Primary (1–5), Junior (6–8).',
                    'Question format: MCQ and written.',
                    'Calculators are not permitted.',
                  ] },
              ] },
              { name: 'Physics', details: [
                { list: [
                    'Eligible categories: Secondary (9–10), Higher Secondary (11–12).',
                    'Question format: Written.',
                  ] },
              ] },
              { name: 'Chemistry', details: [
                { list: [
                    'Eligible categories: Secondary (9–10), Higher Secondary (11–12).',
                    'Question format: Written.',
                  ] },
              ] },
              { name: 'Mathematics', details: [
                { list: [
                    'Eligible categories: Secondary (9–10), Higher Secondary (11–12).',
                    'Question format: Written.',
                  ] },
              ] },
              { name: 'Biology and Life Sciences', details: [
                { list: [
                    'Eligible categories: Secondary (9–10), Higher Secondary (11–12).',
                    'Question format: Written.',
                  ] },
              ] },
            ] },
          { label: 'What you may bring', text: 'Pens, pencils, and a non-programmable scientific calculator (for Secondary and Higher Secondary categories only), etc.' },
          { label: 'What is prohibited', text: 'Calculators are prohibited for Primary and Junior categories. Geometry tools such as rulers, compasses, protractors, dividers, and set squares are also prohibited. Other electronic devices are not permitted.' },
          { label: 'What may be provided', text: 'Question papers, answer sheets, and rough sheets, etc.' },
          { label: 'Judging Criteria', text: 'Accuracy of answers, problem-solving ability, analytical thinking, and performance in live rounds.' },
        ],
      },
      {
        name: 'Theorem Vault',
        subtitle: 'Scientific Research Articles',
        details: [
          { label: 'Description', text: 'Submit an original scientific research article, or formal research proposal on a STEM topic of your choice. Entries do not have to necessarily be peer-reviewed, approved, or indexed by any organization. As they are only high-school level research, case studies following standard research paper structure will suffice! Selected teams’ work may also be posted through our official social media pages, if the participants want to.' },
          { label: 'Participation', text: 'Group (Maximum 2 participants from the same school/college).' },
          { label: 'Mode & Rounds', text: 'Online Submission, single round (Judged remotely)' },
          { label: 'Text language', text: 'Bangla or English' },
          { label: 'Submission Process', text: 'After registering, upload the formatted research manuscript in PDF format to Google Drive. Set sharing to "Anyone with the link can view" and submit the link through the official submission portal.' },
          { label: 'Submission Deadline', text: 'To be announced.' },
          { label: 'Rules', text: 'AI-written text and plagiarized data are prohibited and may result in disqualification. Note that it is only a high-school level competition. Case studies with standard research paper structure are suffice. We will reward those that bring more originality, and have actual basis, rather than copied, or AI generated slop!' },
          { label: 'Judging Criteria', text: 'Rigor, analytical soundness, originality, structure, and practical potential, etc. Most importantly, originality!' },
        ],
      },
      {
        name: 'Sci-Fi Story Writing',
        details: [
          { label: 'Description', text: 'Write an original science fiction short story based on a prompt or excerpt provided on the spot. The prompt may either contain images, or text. There is no strict word limit, whatever you fit within the page, under the given time is sufficient. In fact, quality is more important than the quantity of writing! Stories should bring together scientific ideas and imagination while maintaining an engaging narrative.' },
          { label: 'Participation', text: 'Solo.' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site), single timed writing round.' },
          { label: 'Prompt and writing language', text: 'English' },
          { label: 'What you may bring', text: 'Pens.' },
          { label: 'What may be provided', text: 'Question and writing paper.' },
          { label: 'Judging Criteria', text: 'Creative storytelling, integration of scientific concepts, narrative flow, and prompt relevance, etc. Unlike Bangla literature in board exams, the quantity is completely irrelevant! Grammatic, or language accuracy may be considered as a secondary criteria, although the writing should definitely be clear enough to be read, and have minimum grammatic soundness to begin with.' },
        ],
      },
      {
        name: 'Science Extempore Speech',
        details: [
          { label: 'Description', text: 'Participants get a scientific topic on the spot and a short time to prepare before delivering their speech. They may explain scientific concepts, present arguments, or share their perspectives on the given topic.' },
          { label: 'Participation', text: 'Solo.' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site), single live round.' },
          { label: 'Question language', text: 'Bangla or English' },
          { label: 'What you may bring', text: 'Nothing. Mobile phones, books, and internet access are strictly prohibited during preparation.' },
          { label: 'What may be provided', text: 'Topic slip, preparation paper, etc.' },
          { label: 'Judging Criteria', text: 'Clarity of speech, depth of scientific knowledge, presentation style, etc.' },
        ],
      },
      {
        name: 'Sci-Pitch',
        subtitle: 'Scientific Idea/Concept Presentation',
        details: [
          { label: 'Description', text: 'Teams present an original scientific concept, technological solution, or theoretical framework through a slide presentation. Participants must explain their ideas clearly and respond to questions from the judges.' },
          { label: 'Participation', text: 'Group (Maximum 2 members per team).' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site), single live slide presentation followed by judges\' Q&A.' },
          { label: 'Language', text: 'Bangla or English' },
          { label: 'What you may bring', text: 'Your own laptop, charger, HDMI/VGA adapter, and a flash drive backup.' },
          { label: 'What may be provided', text: 'Projector and screen.' },
          { label: 'Judging Criteria', text: 'Scientific novelty, clarity of presentation, slide design, feasibility, and response to judges\' questions.' },
        ],
      },
      {
        name: 'Paradox Forum',
        subtitle: 'Science-Based Debate',
        details: [
          { label: 'Description', text: 'A team-based debate competition focusing on scientific dilemmas, emerging technologies, bioethics, unproven hypotheses, and unexplained scientific phenomena. Teams compete in multiple knockout rounds, presenting arguments and defending their positions through logical reasoning and scientific understanding.' },
          { label: 'Participation', text: 'Group (3 members per team). Note that the teams will be formed with selected members of debating teams from certain schools and colleges. Application is not open for everyone.' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site)' },
          { label: 'What you may bring', text: 'Pens and notebooks. Electronic devices and internet access are prohibited during preparation and debate rounds, etc.' },
          { label: 'What may be provided', text: 'Debate motion, preparation room, and timekeeping, etc.' },
          { label: 'Judging Criteria', text: 'Logical reasoning, scientific evidence, rebuttal skill, team coordination, and persuasive delivery, etc. Judged by the designated Adjudicators.' },
        ],
      },
      {
        name: 'Public Quiz',
        details: [
          { label: 'Description', text: 'An open quiz competition for literally everyone! Questions appear live on the main stage screen, and participants submit their answers through a web portal using a QR code or link before the countdown ends. The quiz may also take place during the final ceremony.' },
          { label: 'Participation', text: 'Solo (Open to all registered participants and festival visitors). Registration will be on-spot.' },
          { label: 'Mode & Rounds', text: 'On-Site Live Stage and real-time web portal.' },
          { label: 'What you may bring', text: 'Smartphone with an active internet connection.' },
          { label: 'What may be provided', text: 'Live stage screen and web portal access.' },
          { label: 'Judging Criteria', text: 'Accuracy of submitted answers and response speed on the web portal.' },
        ],
      },
      {
        name: 'de-Sci-pher',
        subtitle: 'Science Crossword Puzzle',
        details: [
          { label: 'Description', text: 'A timed crossword competition built around scientific terminology, discoveries, inventions, and the history of science. Participants solve the clues using their knowledge of science and scientific developments.' },
          { label: 'Participation', text: 'Solo.' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site)' },
          { label: 'Question language', text: 'English' },
          { label: 'What you may bring', text: 'Pens or pencils. Phones and calculators are not permitted.' },
          { label: 'What may be provided', text: 'Crossword grid and clue sheet.' },
          { label: 'Judging Criteria', text: 'Number of correct clue entries.' },
        ],
      },
      {
        name: 'Literary & Pop-Culture Science Quiz',
        details: [
          { label: 'Participation', text: 'Group (Maximum 2 members per team).' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site), MCQ and written.' },
          { label: 'Tracks and Syllabus', tracks: [
              { name: 'Sci-nime Quiz', details: [
                { label: 'Description', text: 'A quiz that tests you on both the fictional worlds of popular science fiction, or science based Anime (Japanese animated series’), and the real science behind them. Participants are recommended to binge the shows given in the list, or read up on them.' },
                { label: 'Syllabus', list: [
                    'Orb: On the Movements of the Earth (Chi: Chikyū no Undō ni Tsuite), 2024.',
                    'Parasyte -the maxim- (Kiseijuu: Sei no Kakuritsu), 2014',
                    'Planetes, 2003',
                    'Texhnolyze, 2003',
                  ], ordered: true },
              ] },
              { name: 'Sci-tome Quiz', details: [
                { label: 'Description', text: 'A quiz that tests you on both the fictional worlds of popular science fiction, or science based Anime books, and the real science behind them. Participants are recommended to read the books given in the list, or read up on them.' },
                { label: 'Syllabus', list: [
                    'Hyperion by Dan Simmons, 1989.',
                  ], ordered: true },
              ] },
              { name: 'Sci-flick Quiz', details: [
                { label: 'Description', text: 'A quiz that tests participants on both the fictional worlds of popular science fiction, or science based live-action movies or shows, and the real science behind them. Participants are recommended to binge the shows given in the list, or read up on them.' },
                { label: 'Syllabus', list: [
                    'Breaking Bad (1st Season), 2008.',
                  ], ordered: true },
              ] },
            ] },
          { label: 'What you may bring', text: 'Pens and pencils.' },
          { label: 'What may be provided', text: 'Question and answer sheets.' },
          { label: 'Judging Criteria', text: 'Accuracy of answers regarding pop-culture lore and scientific principles across the tracks.' },
        ],
      },
    ],
  },
  {
    id: 'tech-con',
    name: 'Tech-Con',
    items: [
      {
        name: 'Robo Soccer',
        details: [
          { label: 'Description', text: 'Build and program a robot to compete against another robot in a soccer arena. The objective is to control the ball and score goals against the opposing team within the given match time.' },
          { label: 'Participation', text: 'Group (Maximum 3 members per team from the same school/college).' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site), knockout arena tournament.' },
          { label: 'What you may bring', text: 'Your own wired or wireless robot, controller, spare batteries, and repair tools.' },
          { label: 'What may be provided', text: 'Soccer arena, match ball, and charging points.' },
          { label: 'Judging Criteria', text: 'Number of goals scored per match. Organizers are not responsible for hardware damage caused during collisions.' },
        ],
      },
      {
        name: 'Line Following Robot (LFR)',
        details: [
          { label: 'Description', text: 'Build and program an autonomous robot that can follow a designated track from start to finish. The course includes curves, sharp turns, intersections, and gaps, testing the robot\'s speed, accuracy, and ability to stay on track.' },
          { label: 'Participation', text: 'Group (Maximum 3 members per team from the same school/college).' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site), timed track trials consisting of qualifiers and a final track.' },
          { label: 'What you may bring', text: 'Your own autonomous robot, calibrated sensors, batteries, and a laptop for on-site code or PID tuning.' },
          { label: 'What may be provided', text: 'Official competition track and calibration zone.' },
          { label: 'Judging Criteria', text: 'Fastest track completion time with the fewest track deviations and restarts.' },
        ],
      },
      {
        name: 'Webpage Design',
        details: [
          { label: 'Description', text: 'Design and develop a functional, responsive website based on a given scientific or event-related theme. Participants must host their websites online and submit the live link, source code repository, and a short video walkthrough for evaluation.' },
          { label: 'Participation', text: 'Group (Maximum 2 members per team).' },
          { label: 'Mode & Rounds', text: 'Online Submission, single round (Judged remotely).' },
          { label: 'Submission Process', text: 'Host your website using GitHub Pages, Vercel, Netlify, or any other suitable hosting service. Submit the live website URL, source code repository link, and a short video walkthrough through the official submission portal.' },
          { label: 'Submission Deadline', text: 'To be announced.' },
          { label: 'Judging Criteria', text: 'UI/UX design, responsiveness across mobile and desktop devices, clean code architecture, creativity, and relevance to the theme.' },
          { label: 'Rules', text: 'AI-generated code and design are prohibited.' },
        ],
      },
      {
        name: 'Hydro-Thrust',
        subtitle: 'Watercraft Challenge',
        details: [
          { label: 'Description', text: 'Teams design and build a custom motorized or mechanical watercraft and race it along a designated water course. The challenge tests the craft\'s speed, directional stability, and overall engineering.' },
          { label: 'Participation', text: 'Group (Maximum 3 members per team).' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site), water-lane time trial or race.' },
          { label: 'What you may bring', text: 'Your own waterproofed boat or watercraft, controller, and batteries.' },
          { label: 'What may be provided', text: 'Water track or pool and start/finish timing setup.' },
          { label: 'Judging Criteria', text: 'Fastest course completion time, directional stability, and propulsion engineering.' },
        ],
      },
    ],
  },
  {
    id: 'engineering-atelier',
    name: 'Engineering Atelier',
    details: [
      { label: 'General Materials Policy', text: 'Exact dimensional and material restrictions will be published prior to the fest. Participants must bring their own construction materials, such as popsicle sticks, balsa wood, glue, cardboard, paper, and tape. Testing materials and equipment, including eggs, calibrated weights, load-testing platforms, and drop or launch rigs, will be provided by the organizers.' },
    ],
    items: [
      {
        name: 'Techne Blueprint',
        subtitle: 'Conceptual Art',
        details: [
          { label: 'Description', text: 'Illustrate an engineering concept, futuristic machine, or technical blueprint based on a prompt provided on the spot. The drawing should communicate the idea through clear technical details and thoughtful design.' },
          { label: 'Participation', text: 'Solo.' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site), single timed drawing round.' },
          { label: 'What you may bring', text: 'Pencils, technical pens, erasers, rulers, compasses, and other geometry tools. Colour pencils may be used, but fluid paints, brushes, and other messy colouring materials are prohibited. Colouring is optional.' },
          { label: 'What may be provided', text: 'Drawing paper and prompt.' },
          { label: 'Judging Criteria', text: 'Engineering logic and feasibility, technical detail, originality, and artistic clarity.' },
        ],
      },
      {
        name: 'Structifex',
        subtitle: 'Truss/Bridge Building Challenge',
        details: [
          { label: 'Description', text: 'Design and construct a model bridge within specified limits for span, width, and weight. The completed structure is tested using a load-testing setup to determine how much weight it can support in relation to its own weight.' },
          { label: 'Participation', text: 'Group (Maximum 3 members per team).' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site), inspection and live load-testing round.' },
          { label: 'What you may bring', text: 'A pre-built bridge or permitted construction materials, depending on the published guidelines.' },
          { label: 'What may be provided', text: 'Span testing rig and calibrated weights.' },
          { label: 'Judging Criteria', text: 'Strength-to-weight ratio, calculated by dividing the maximum load supported before structural failure by the bridge\'s own weight.' },
        ],
      },
      {
        name: 'Columna Altis',
        subtitle: 'Tower Building',
        details: [
          { label: 'Description', text: 'Construct a freestanding tower using permitted materials while meeting the specified height and base-size requirements. The structure is tested for stability and its ability to support a load placed at the top.' },
          { label: 'Participation', text: 'Group (Maximum 3 members per team).' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site), inspection and live stability/load-testing round.' },
          { label: 'What you may bring', text: 'Permitted construction materials according to the published guidelines.' },
          { label: 'What may be provided', text: 'Level testing platform, measuring rig, and test weights.' },
          { label: 'Judging Criteria', text: 'Maximum height achieved, structural stability under load, and material efficiency.' },
        ],
      },
      {
        name: 'Aerovolare',
        subtitle: 'Aerodynamics/Aircraft-Building Challenge',
        details: [
          { label: 'Description', text: 'Design and build a custom glider or non-commercial model aircraft capable of flying without powered propulsion. The competition tests aerodynamic design through flight distance, time in the air, and overall flight stability.' },
          { label: 'Participation', text: 'Group (Maximum 3 members per team).' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site), live flight trials.' },
          { label: 'What you may bring', text: 'Your custom-built glider or aircraft and permitted repair adhesives.' },
          { label: 'What may be provided', text: 'Indoor or outdoor launch zone and distance/time measurement markers.' },
          { label: 'Judging Criteria', text: 'Maximum straight-line flight distance, hang time, and flight stability.' },
        ],
      },
      {
        name: 'Ovum Scutum',
        subtitle: 'Egg-Drop Challenge',
        details: [
          { label: 'Description', text: 'Design and build a lightweight protective capsule to keep a raw egg intact when dropped from increasing heights onto a hard surface. The challenge tests creativity, structural design, and the ability to absorb impact while keeping the egg safe.' },
          { label: 'Participation', text: 'Group (Maximum 3 members per team).' },
          { label: 'Mode & Rounds', text: 'Offline (On-Site), progressive-height drop rounds.' },
          { label: 'What you may bring', text: 'Permitted shock-absorbing and structural materials according to the published rules.' },
          { label: 'What may be provided', text: 'Raw egg, inspected and sealed inside the device immediately before the drop, and target landing platform.' },
          { label: 'Judging Criteria', text: 'Egg survival without cracks at the maximum drop height, capsule weight, and landing accuracy near the target centre.' },
        ],
      },
      {
        name: 'Solid Forge',
        subtitle: '3D Engineering Design',
        details: [
          { label: 'Description', text: 'Create a detailed 3D mechanical assembly or scientific and engineering model using CAD software or Blender, based on a given prompt and set of constraints. Entries are evaluated on modelling accuracy, technical complexity, design quality, and creativity.' },
          { label: 'Participation', text: 'Group (Maximum 2 members per team).' },
          { label: 'Mode & Rounds', text: 'Online Submission, single round (Judged remotely).' },
          { label: 'Submission Process', text: 'Upload your native project files (.blend, .step, .f3d, .sldprt, or equivalent) along with high-resolution renders from multiple angles or a turntable video to Google Drive. Set sharing to "Anyone with the link can view" and submit the link through the official submission portal.' },
          { label: 'Submission Deadline', text: 'To be announced.' },
          { label: 'Judging Criteria', text: 'Geometric precision, adherence to constraints, modelling complexity, rendering quality, and engineering creativity.' },
          { label: 'Rules', text: 'AI-generated 3D meshes and assets are strictly prohibited and may result in disqualification.' },
        ],
      },
    ],
  },
]
export const SEGMENTS = SEGMENT_DATA.map((s) => ({ ...s, events: s.items.map((e) => e.name) }))
export const ALL_EVENTS = SEGMENTS.flatMap((s) => s.events.map((name) => ({ name, segment: s.name })))

export const STEPS = [
  { t: 'Create your account', d: 'Sign up and fill in your profile.' },
  { t: 'Pick your events', d: 'Open your dashboard and choose the events you want to join.' },
  { t: 'Fill the event form', d: 'Each event has its own form. Team events need teammates from your institution, added by email. Paid events need a transaction ID.' },
  { t: 'Wait for the check', d: 'The organizers verify your registration. You will see the result in Messages in your dashboard.' },
]

export const RULES = {
  participants: [
    'Wear your school or college uniform and carry your ID card.',
    'Bags or materials unrelated to the event are not allowed.',
  ],
  visitors: [
    'Students must wear school or college uniform.',
    'Guardians must bring their National ID card.',
    'Additional bags or materials are not allowed inside the venue.',
  ],
  general: 'Cooperate with the club for a smooth festival. Each event has its own rules in the events section.',
}

export const FAQ = [
  { q: 'Can I join more than one event?', a: "Yes, you can select several in one registration. The schedule isn't announced yet, so check for time clashes once it's published." },
  { q: 'How do I know my registration is confirmed?', a: 'Open Messages in your dashboard. The site sends no email or SMS.' },
  { q: 'My registration was not confirmed. Can I try again?', a: 'Yes. Read the reason in Messages, fix the problem and register for the event again from your dashboard.' },
  { q: 'How do I add teammates?', a: 'Your teammates need an account with the same institution as yours. Add them by email in the event form. They will see the team in their dashboard and do not need to register again.' },
  { q: 'Do I need to register for the Public Quiz?', a: 'No. It was open to all visitors last year.' },
  { q: 'When and where is the festival?', a: '' },
]

export const CLASSES = ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Other']
export const GENDERS = ['Male', 'Female', 'Other']
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
export const PAY_METHODS = ['bKash', 'Nagad', 'Rocket', 'Other']