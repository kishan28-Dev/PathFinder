// Verified, real, genuinely free learning resources. Every URL below points to the
// official site/documentation/course hub of a well-established provider — never a
// fabricated deep link. "rating" is CareerPath AI's own internal curation score
// (not a scraped external rating), and "duration" is left as "Self-paced" wherever
// the source doesn't publish one fixed figure, to avoid inventing a number.
// `skillSlug` is resolved to a Skill ObjectId during seeding.
module.exports = [
  // HTML
  { skillSlug: 'html', title: 'HTML Docs', provider: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML', type: 'documentation', level: 'beginner', duration: 'Self-paced', rating: 4.8, tags: ['html', 'reference'], description: 'The definitive, authoritative reference for HTML elements and attributes.' },
  { skillSlug: 'html', title: 'freeCodeCamp Curriculum', provider: 'freeCodeCamp', url: 'https://www.freecodecamp.org/learn/', type: 'course', level: 'beginner', duration: 'Self-paced', rating: 4.7, tags: ['html', 'project-based'], description: 'Free, project-based curriculum covering HTML fundamentals through full stack development.' },
  { skillSlug: 'html', title: 'Foundations Path', provider: 'The Odin Project', url: 'https://www.theodinproject.com/', type: 'course', level: 'beginner', duration: 'Self-paced', rating: 4.7, tags: ['html', 'full-stack'], description: 'A free, community-driven full stack curriculum starting from HTML/CSS foundations.' },

  // CSS
  { skillSlug: 'css', title: 'CSS Docs', provider: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS', type: 'documentation', level: 'beginner', duration: 'Self-paced', rating: 4.8, tags: ['css', 'reference'], description: 'Comprehensive reference and guides for CSS layout, styling, and responsive design.' },
  { skillSlug: 'css', title: 'CSS-Tricks', provider: 'CSS-Tricks', url: 'https://css-tricks.com/', type: 'article', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['css', 'layout'], description: 'In-depth articles and guides on modern CSS techniques like Flexbox and Grid.' },

  // JavaScript
  { skillSlug: 'javascript', title: 'The Modern JavaScript Tutorial', provider: 'javascript.info', url: 'https://javascript.info/', type: 'tutorial', level: 'beginner', duration: 'Self-paced', rating: 4.9, tags: ['javascript', 'fundamentals'], description: 'A thorough, well-structured tutorial covering JavaScript from basics to advanced topics.' },
  { skillSlug: 'javascript', title: 'JavaScript Guide', provider: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.8, tags: ['javascript', 'reference'], description: 'The authoritative guide to JavaScript language features and APIs.' },
  { skillSlug: 'javascript', title: 'freeCodeCamp Curriculum', provider: 'freeCodeCamp', url: 'https://www.freecodecamp.org/learn/', type: 'course', level: 'intermediate', duration: 'Self-paced', rating: 4.7, tags: ['javascript', 'algorithms'], description: 'Free JavaScript algorithms and data structures certification with hands-on projects.' },

  // TypeScript
  { skillSlug: 'typescript', title: 'TypeScript Handbook', provider: 'TypeScript', url: 'https://www.typescriptlang.org/docs/handbook/intro.html', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.8, tags: ['typescript'], description: 'The official handbook covering TypeScript types, interfaces, and generics.' },

  // React
  { skillSlug: 'react', title: 'React Documentation', provider: 'react.dev', url: 'https://react.dev/learn', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.9, tags: ['react', 'hooks'], description: 'The official, modern React docs with interactive examples covering hooks and patterns.' },
  { skillSlug: 'react', title: 'freeCodeCamp Curriculum', provider: 'freeCodeCamp', url: 'https://www.freecodecamp.org/learn/', type: 'course', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['react', 'front-end'], description: 'Free front-end libraries certification including React fundamentals and projects.' },

  // Git
  { skillSlug: 'git', title: 'Learn Git Branching', provider: 'Learn Git Branching', url: 'https://learngitbranching.js.org/', type: 'practice', level: 'beginner', duration: 'Self-paced', rating: 4.8, tags: ['git', 'interactive'], description: 'An interactive visual playground for practicing Git branching, merging, and rebasing.' },
  { skillSlug: 'git', title: 'Git Documentation', provider: 'Git', url: 'https://git-scm.com/doc', type: 'documentation', level: 'beginner', duration: 'Self-paced', rating: 4.6, tags: ['git', 'reference'], description: 'The official Git reference and the free Pro Git book.' },

  // Node.js
  { skillSlug: 'nodejs', title: 'Node.js Documentation', provider: 'Node.js', url: 'https://nodejs.org/en/docs', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['nodejs'], description: 'Official Node.js API documentation and guides.' },
  { skillSlug: 'nodejs', title: 'freeCodeCamp Curriculum', provider: 'freeCodeCamp', url: 'https://www.freecodecamp.org/learn/', type: 'course', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['nodejs', 'backend'], description: 'Free backend development certification covering Node.js fundamentals.' },

  // Express
  { skillSlug: 'express', title: 'Express Documentation', provider: 'Express', url: 'https://expressjs.com/', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['express', 'api'], description: 'Official Express.js guides for routing, middleware, and building REST APIs.' },
  { skillSlug: 'express', title: 'Getting Started Guide', provider: 'Express', url: 'https://expressjs.com/en/starter/installing.html', type: 'documentation', level: 'beginner', duration: 'Self-paced', rating: 4.5, tags: ['express'], description: 'Step-by-step guide to installing and scaffolding your first Express app.' },

  // REST APIs
  { skillSlug: 'rest-apis', title: 'HTTP Overview', provider: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.7, tags: ['rest', 'http'], description: 'Explains the HTTP protocol that underpins every REST API.' },

  // MongoDB
  { skillSlug: 'mongodb', title: 'MongoDB University', provider: 'MongoDB', url: 'https://learn.mongodb.com/', type: 'course', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['mongodb', 'nosql'], description: "MongoDB's own free courses on data modeling, CRUD, and aggregation." },
  { skillSlug: 'mongodb', title: 'MongoDB Manual', provider: 'MongoDB', url: 'https://www.mongodb.com/docs/', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.5, tags: ['mongodb', 'reference'], description: 'Official reference documentation for MongoDB and Mongoose-adjacent concepts.' },

  // SQL
  { skillSlug: 'sql', title: 'SQL Tutorial', provider: 'W3Schools', url: 'https://www.w3schools.com/sql/', type: 'tutorial', level: 'beginner', duration: 'Self-paced', rating: 4.4, tags: ['sql'], description: 'A beginner-friendly, example-driven SQL tutorial with a live try-it editor.' },
  { skillSlug: 'sql', title: 'SQL Tutorial', provider: 'Mode', url: 'https://mode.com/sql-tutorial/', type: 'tutorial', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['sql', 'analytics'], description: 'A free, analytics-focused SQL tutorial that goes from basics to advanced queries.' },

  // Auth & Security Basics
  { skillSlug: 'auth-security-basics', title: 'OWASP Top 10', provider: 'OWASP', url: 'https://owasp.org/www-project-top-ten/', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.7, tags: ['security', 'web'], description: 'The industry-standard list of the most critical web application security risks.' },
  { skillSlug: 'auth-security-basics', title: 'Cheat Sheet Series', provider: 'OWASP', url: 'https://cheatsheetseries.owasp.org/', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.7, tags: ['security', 'authentication'], description: 'Concise, practical guidance for implementing authentication and session security correctly.' },

  // Deployment & DevOps Basics
  { skillSlug: 'deployment-devops-basics', title: 'GitHub Actions Docs', provider: 'GitHub', url: 'https://docs.github.com/en/actions', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['ci-cd', 'deployment'], description: 'Official docs for automating build, test, and deployment workflows.' },
  { skillSlug: 'deployment-devops-basics', title: 'Get Started with Docker', provider: 'Docker', url: 'https://docs.docker.com/get-started/', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['docker', 'deployment'], description: 'Official introduction to containerizing and deploying applications with Docker.' },

  // Python
  { skillSlug: 'python', title: 'The Python Tutorial', provider: 'Python.org', url: 'https://docs.python.org/3/tutorial/', type: 'documentation', level: 'beginner', duration: 'Self-paced', rating: 4.7, tags: ['python'], description: "Python's official tutorial covering the language from first principles." },
  { skillSlug: 'python', title: 'freeCodeCamp Curriculum', provider: 'freeCodeCamp', url: 'https://www.freecodecamp.org/learn/', type: 'course', level: 'beginner', duration: 'Self-paced', rating: 4.6, tags: ['python'], description: 'Free scientific computing with Python certification and projects.' },

  // Pandas
  { skillSlug: 'pandas', title: 'Getting Started with Pandas', provider: 'pandas', url: 'https://pandas.pydata.org/docs/getting_started/index.html', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['pandas', 'data'], description: 'Official getting-started guides and tutorials for the pandas library.' },
  { skillSlug: 'pandas', title: 'Pandas', provider: 'Kaggle Learn', url: 'https://www.kaggle.com/learn/pandas', type: 'course', level: 'intermediate', duration: 'Self-paced', rating: 4.7, tags: ['pandas', 'data'], description: 'A free, hands-on micro-course for data manipulation with pandas.' },

  // NumPy
  { skillSlug: 'numpy', title: 'NumPy: the absolute basics', provider: 'NumPy', url: 'https://numpy.org/doc/stable/user/absolute_beginners.html', type: 'documentation', level: 'beginner', duration: 'Self-paced', rating: 4.6, tags: ['numpy'], description: "NumPy's official beginner guide to arrays and numerical computing." },

  // Data Visualization
  { skillSlug: 'data-visualization', title: 'Data Visualization', provider: 'Kaggle Learn', url: 'https://www.kaggle.com/learn/data-visualization', type: 'course', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['visualization'], description: 'A free micro-course on building clear, effective charts from data.' },

  // Statistics
  { skillSlug: 'statistics', title: 'Statistics and Probability', provider: 'Khan Academy', url: 'https://www.khanacademy.org/math/statistics-probability', type: 'course', level: 'beginner', duration: 'Self-paced', rating: 4.8, tags: ['statistics'], description: 'A comprehensive, free course covering statistics fundamentals with practice exercises.' },

  // Excel
  { skillSlug: 'excel', title: 'Excel Tutorials', provider: 'GCFGlobal', url: 'https://edu.gcfglobal.org/en/excel/', type: 'tutorial', level: 'beginner', duration: 'Self-paced', rating: 4.5, tags: ['excel'], description: 'Free, beginner-friendly Excel lessons from formulas to pivot tables.' },

  // Machine Learning
  { skillSlug: 'machine-learning', title: 'Machine Learning Crash Course', provider: 'Google', url: 'https://developers.google.com/machine-learning/crash-course', type: 'course', level: 'intermediate', duration: 'Self-paced', rating: 4.7, tags: ['machine-learning'], description: "Google's free, practical introduction to machine learning concepts." },
  { skillSlug: 'machine-learning', title: 'Intro to Machine Learning', provider: 'Kaggle Learn', url: 'https://www.kaggle.com/learn/intro-to-machine-learning', type: 'course', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['machine-learning'], description: 'A free, hands-on micro-course to train your first models.' },

  // Deep Learning
  { skillSlug: 'deep-learning', title: 'Practical Deep Learning for Coders', provider: 'fast.ai', url: 'https://course.fast.ai/', type: 'course', level: 'advanced', duration: 'Self-paced', rating: 4.8, tags: ['deep-learning'], description: 'A free, project-first deep learning course from the fast.ai team.' },

  // NLP
  { skillSlug: 'nlp', title: 'NLP Course', provider: 'Hugging Face', url: 'https://huggingface.co/learn/nlp-course', type: 'course', level: 'advanced', duration: 'Self-paced', rating: 4.7, tags: ['nlp', 'transformers'], description: 'A free course on modern NLP using the Hugging Face ecosystem.' },

  // Cybersecurity Fundamentals
  { skillSlug: 'cybersecurity-fundamentals', title: 'Free Courses', provider: 'Cybrary', url: 'https://www.cybrary.it/', type: 'course', level: 'beginner', duration: 'Self-paced', rating: 4.4, tags: ['security'], description: 'A large catalog of free introductory cybersecurity courses.' },

  // Network Security
  { skillSlug: 'network-security', title: 'Networking Academy', provider: 'Cisco', url: 'https://www.netacad.com/', type: 'course', level: 'intermediate', duration: 'Self-paced', rating: 4.5, tags: ['networking', 'security'], description: "Cisco's free networking and security courses used worldwide." },

  // Ethical Hacking
  { skillSlug: 'ethical-hacking', title: 'Free Rooms', provider: 'TryHackMe', url: 'https://tryhackme.com/', type: 'practice', level: 'advanced', duration: 'Self-paced', rating: 4.7, tags: ['pentesting', 'hands-on'], description: 'Guided, hands-on hacking labs with a substantial free tier.' },

  // Cryptography
  { skillSlug: 'cryptography', title: 'Cryptography', provider: 'Khan Academy', url: 'https://www.khanacademy.org/computing/computer-science/cryptography', type: 'course', level: 'advanced', duration: 'Self-paced', rating: 4.6, tags: ['cryptography'], description: 'A free course covering the history and mathematics of cryptography.' },

  // AWS
  { skillSlug: 'aws', title: 'AWS Skill Builder', provider: 'AWS', url: 'https://skillbuilder.aws/', type: 'course', level: 'intermediate', duration: 'Self-paced', rating: 4.5, tags: ['aws', 'cloud'], description: "AWS's own free digital training library." },

  // Docker
  { skillSlug: 'docker', title: 'Get Started with Docker', provider: 'Docker', url: 'https://docs.docker.com/get-started/', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['docker'], description: 'Official step-by-step introduction to containers and Docker.' },

  // Linux
  { skillSlug: 'linux', title: 'Linux Journey', provider: 'Linux Journey', url: 'https://linuxjourney.com/', type: 'tutorial', level: 'beginner', duration: 'Self-paced', rating: 4.6, tags: ['linux', 'command-line'], description: 'A free, friendly path through the Linux command line and administration basics.' },

  // CI/CD
  { skillSlug: 'ci-cd', title: 'GitHub Actions Docs', provider: 'GitHub', url: 'https://docs.github.com/en/actions', type: 'documentation', level: 'intermediate', duration: 'Self-paced', rating: 4.6, tags: ['ci-cd'], description: 'Build automated pipelines directly from your GitHub repository.' },

  // UI/UX Design Principles
  { skillSlug: 'ui-ux-design-principles', title: 'Laws of UX', provider: 'Laws of UX', url: 'https://lawsofux.com/', type: 'article', level: 'beginner', duration: 'Self-paced', rating: 4.6, tags: ['ux', 'principles'], description: 'A free collection of psychology principles designers should know.' },
  { skillSlug: 'ui-ux-design-principles', title: 'Articles', provider: 'Nielsen Norman Group', url: 'https://www.nngroup.com/articles/', type: 'article', level: 'intermediate', duration: 'Self-paced', rating: 4.8, tags: ['ux', 'research'], description: 'Free, research-backed articles from the leading UX research firm.' },

  // Figma
  { skillSlug: 'figma', title: 'Figma Help Center', provider: 'Figma', url: 'https://help.figma.com/hc/en-us', type: 'documentation', level: 'beginner', duration: 'Self-paced', rating: 4.5, tags: ['figma'], description: 'Official guides for learning the Figma design tool.' },

  // User Research
  { skillSlug: 'user-research', title: 'Articles', provider: 'Nielsen Norman Group', url: 'https://www.nngroup.com/articles/', type: 'article', level: 'intermediate', duration: 'Self-paced', rating: 4.8, tags: ['research', 'ux'], description: 'Practical, evidence-based guidance on planning and running user research.' },
];
