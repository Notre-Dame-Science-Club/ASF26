'use strict';
// Segments and events, shared by the website and the server.
// Based on last year's festival. Update this file when the final list is announced.
// format: solo | team. mode: onsite | online. open: false means no registration is needed.
(root => {
  const SCHOOL_PAIR = 'At most 2 members, both from the same school or college.';
  const OWN_ROBOT = 'Bring your own robot. Follow safety instructions and take care of your equipment.';
  const LATER = 'The submission method and deadline will be announced.';
  const ART_CATS = 'Junior (6-8), Secondary (9-10), Higher Secondary (11-12)';
  const ev = (id, name, format, mode, about, rules = [], extra = {}) => ({ id, name, format, mode, about, rules, ...extra });

  const SEGMENTS = [
    { name: 'Project Expo', art: 'project_expo', tagline: 'Show the project you built.', events: [
      ev('expo-bio-chem', 'Jagadish Chandra Bose (Biology and Chemistry)', 'team', 'onsite', 'Present an original project that tackles a real problem in the life sciences.', ['Judged on scientific depth, innovation and presentation.']),
      ev('expo-physics', 'Jamal Nazrul Islam (Physics)', 'team', 'onsite', 'Present a hands-on physics project that connects theory with practical use.', ['Judged on scientific accuracy, problem solving and communication.']),
      ev('expo-ict', 'Nikola Tesla (ICT)', 'team', 'onsite', 'Demonstrate a technology or computing project.', ['Judged on innovation, technical execution, real-world use and clarity.'])] },
    { name: 'Art and Design', art: 'art_design', tagline: 'Visual art, digital media and creative expression.', events: [
      ev('wall-magazine', 'Wall Magazine', 'team', 'onsite', 'Design and produce a wall magazine.', [SCHOOL_PAIR, 'Judged on layout, content, creativity and visual appeal.'], { categories: ART_CATS }),
      ev('digital-poster', 'Digital Poster Designing', 'solo', 'online', 'Design a poster on a theme of your choice, where every colour and element has a purpose.', ['Judged on aesthetics, originality and communication of the idea.', LATER]),
      ev('scrapbook', 'Scrapbook', 'team', 'onsite', 'Make a science-themed scrapbook with text, images and mixed media.', [SCHOOL_PAIR, 'Judged on creativity, cohesion and artistic execution.'], { categories: ART_CATS }),
      ev('conceptual-art', 'Conceptual Art', 'solo', 'onsite', 'Express a scientific or philosophical idea through art. The prompt is given on the day.', ['Colour is optional. Colour pencils are allowed.', 'Fluid colours and colours that need a brush are not allowed.', 'Judged on concept depth, originality and artistic quality.']),
      ev('videography', 'Videography', 'solo', 'online', 'Submit a short science-themed film on a theme of your choice.', ['Judged on storytelling, camera work, editing and scientific relevance.', LATER]),
      ev('memeology', 'Meme-o-logy', 'solo', 'online', 'Create original science memes on a given theme.', ['Entries must be your own work.', 'Judged on creativity, scientific accuracy, clarity and humour.', LATER])] },
    { name: 'Scholar Hunt', art: 'scholar_hunt', tagline: 'Olympiad, writing, quiz and speaking.', events: [
      ev('olympiad', 'Fr. Timm Memorial Science Olympiad', 'solo', 'onsite', 'A science olympiad across physics, mathematics, chemistry and biology.', ['Mostly problem solving: one-word, descriptive or multiple-choice questions.', 'A second round is held for Secondary and Higher Secondary qualifiers only.', 'Non-programmable scientific calculators are allowed for those two categories only.'], { categories: 'Primary (5-6), Junior (7-8), Secondary (9-10), Higher Secondary (11-12)' }),
      ev('theorem-vault', 'Theorem Vault', 'team', 'online', 'Submit an original research article on a scientific topic of your choice.', [SCHOOL_PAIR, 'The research should show originality and practical use.', LATER]),
      ev('scifi-writing', 'Sci-Fi Story Writing', 'solo', 'onsite', 'Write science fiction that builds on a short text given to you.', ['No word limit or fixed form, but the story must stay relevant.', 'Judged on scientific plausibility, creativity and storytelling.']),
      ev('scinime-quiz', 'Sci-Nime Quiz', 'solo', 'onsite', 'A quiz on the science behind science-fiction anime.', ["Last year's titles: Neon Genesis Evangelion, Serial Experiments Lain, Steins;Gate and Pluto. This year's list will be announced."]),
      ev('extempore', 'Extempore Speech', 'solo', 'onsite', 'Speak on a topic that you receive on the spot.', ['You get some preparation time.', 'Phones, books and other aids are not allowed.', 'Judged on content, accuracy, confidence and delivery.'])] },
    { name: 'Tech Con', art: 'tech_zone', tagline: 'Robotics, searching skills and web design.', events: [
      ev('robo-soccer', 'Robo Soccer', 'team', 'onsite', 'Build a robot that can chase the ball and score.', [SCHOOL_PAIR, 'The robot must follow the usual robo soccer contest format.', OWN_ROBOT]),
      ev('line-follower', 'Line Following Robot', 'team', 'onsite', 'Build an autonomous robot that follows a course quickly and accurately.', [SCHOOL_PAIR, OWN_ROBOT]),
      ev('google-it', 'Google It', 'solo', 'onsite', 'Find the right answer from the right source faster than everyone else.', ['Bring your own device with its own internet connection.', 'AI chatbots are strictly prohibited.']),
      ev('web-design', 'Web Page Designing', 'solo', 'online', 'Design and build a working web page on a given theme.', ['Last year, entries were a video demo or a live website link.', 'Judged on UI and UX, code quality, responsiveness and creativity.', LATER])] },
    { name: 'Seconds to Beat', art: 'rubics', tagline: "Rubik's Cube speed solving.", events: [
      ev('rubiks-cube', "Rubik's Cube Solving (3×3×3)", 'solo', 'onsite', 'Solve the cube in the fastest time you can.', ["The cube and required equipment are provided."])] },
    { name: 'Sci-Venture', art: 'sci_venture', tagline: 'Puzzles and paradoxes.', events: [
      ev('conundrum', 'Conundrum Paradox', 'solo', 'onsite', 'Solve puzzles, paradoxes and logic problems that test creativity and critical thinking.', ['It began as a special segment for the club\'s 70th anniversary.'])] },
    { name: 'General Knowledge', art: 'gkc', tagline: 'The General Knowledge Competition.', events: [
      ev('team-quiz', 'Team Based Quiz', 'team', 'onsite', 'Answer a wide range of questions as a team through elimination rounds.'),
      ev('solo-quiz', 'Solo Quiz', 'solo', 'onsite', 'Science, history, current affairs and more. Breadth and quick recall matter.'),
      ev('old-school-quiz', 'Old School Quiz', 'solo', 'onsite', 'A traditional quiz with timeless questions.')] },
    { name: 'Public Events', art: 'public_events', tagline: 'Open to every visitor.', events: [
      ev('public-quiz', 'Public Quiz', 'solo', 'onsite', 'An open quiz for all visitors, even those who have not registered.', ['Last year, visitors scanned a QR code on campus to answer within the time limit.'], { open: false })] },
    { name: 'Mystery Event', art: 'mystery_event', tagline: 'To be revealed by the club.', events: [] }
  ];
  const EVENTS = SEGMENTS.flatMap(s => s.events.map(e => ({ ...e, segment: s.name })));
  const data = { SEGMENTS, EVENTS, JOINABLE: EVENTS.filter(e => e.open !== false) };
  if (typeof module === 'object') module.exports = data; else Object.assign(root, data);
})(this);
