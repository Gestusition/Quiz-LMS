/**
 * What each address does, in one line, for the page that describes the API. A test makes sure that none is missing.
 * A second text says who may call it where the role alone is not enough.
 */
const TEACH = 'Teachers of the course';
const MEMBERS = 'Everybody in the course';
type Text = [does: string, who?: string];

export const API_TEXTS: Record<string, Text> = {
  // Signing in
  'GET /session': ['Who is signed in, the name of the school, and whether the first admin is still missing'],
  'POST /auth/sign-in': ['Signs in with a number or email and a password, and sets the cookie'],
  'POST /auth/code': ['Signs in with a code that works once. A new password has to follow'],
  'POST /auth/help': ['Asks the admins for a code. The answer is the same whether the account exists or not'],
  'POST /auth/password': ['Chooses a new password and signs out every other device', 'Yourself'],
  'POST /auth/setup': ['Makes the first admin with the setup key from the log of the server'],
  'POST /auth/sign-out': ['Ends the session of this device'],
  'GET /me': ['Your own account with the devices that are signed in', 'Yourself'],
  'PATCH /me': ['Changes your email or picture', 'Yourself'],
  'DELETE /me/devices/{id}': ['Signs out one of your devices', 'Yourself'],
  // My pages
  'GET /my/home': ['The first page of a student: what comes next, new results, courses and messages'],
  'GET /my/work': ['Everything that is due for a student, over all courses'],
  'GET /my/today': ['The day of a teacher: running quizzes, lectures and what comes next'],
  'GET /my/teaching': ['The courses that you teach, with the average of every student'],
  'GET /my/calendar': ['Lectures, openings and ends between two days'],
  'GET /my/grades': ['The grades of a student in every course'],
  'GET /search': ['Finds courses, weeks, work, questions, people and messages that you may see'],
  // Courses
  'GET /courses': ['The courses that you are in. Admins get all of them'],
  'POST /courses': ['Makes a course. A teacher who makes one is in it'],
  'GET /courses/{id}': ['A course with its weeks, teachers and timetable', MEMBERS],
  'PATCH /courses/{id}': ['Changes the settings of a course', TEACH],
  'DELETE /courses/{id}': ['Deletes a course in which no student has worked yet', TEACH],
  'POST /courses/{id}/copy': ['Copies weeks, files and links into another term and moves the dates', TEACH],
  'PUT /courses/{id}/star': ['Puts a star on a course for yourself, or takes it off', MEMBERS],
  'GET /courses/{id}/people': ['Who is in the course. Students see only names', MEMBERS],
  'POST /courses/{id}/people': ['Adds people, or brings back those who left', TEACH],
  'DELETE /courses/{id}/people/{userId}': ['Takes somebody out. Their work stays', TEACH],
  'POST /courses/{id}/weeks': ['Adds a week', TEACH],
  'GET /weeks/{id}': ['A week with its text, files, links and work', MEMBERS],
  'PATCH /weeks/{id}': ['Changes a week, or sets when students see it', TEACH],
  'DELETE /weeks/{id}': ['Deletes a week with its files', TEACH],
  'POST /weeks/{id}/files': ['Adds files to a week', TEACH],
  'POST /weeks/{id}/links': ['Adds a link to a week', TEACH],
  'PUT /weeks/{id}/materials/order': ['Puts the files and links of a week in a new order', TEACH],
  'PATCH /materials/{id}': ['Changes the title of a file or link, or sets from when until when students see it', TEACH],
  'DELETE /materials/{id}': ['Removes a file or link', TEACH],
  'PUT /materials/{id}/done': ['Ticks a file or link off for yourself', MEMBERS],
  'GET /files/{id}': ['Sends a file to everybody who may see the place where it is used', 'Whoever may see it'],
  // Questions
  'GET /courses/{id}/questions': [
    'The question bank with how often each question was used and how well it went',
    TEACH
  ],
  'POST /courses/{id}/questions': ['Adds a question to the bank', TEACH],
  'POST /courses/{id}/questions/many': ['Adds up to 50 questions, and puts them into a quiz if one is named', TEACH],
  'PATCH /courses/{id}/topics': ['Renames a topic for all its questions', TEACH],
  'POST /courses/{id}/pictures': ['Uploads a picture for a question', TEACH],
  'POST /courses/{id}/questions/copies': [
    'Copies questions from other courses, also those that were shared with you',
    TEACH
  ],
  'GET /questions/{id}': [
    'A question with its right answer and what students picked',
    `${TEACH}, and those it was shared with`
  ],
  'PUT /questions/{id}': [
    'Changes a question. Exams that were taken keep the old one',
    `${TEACH}, and those who may edit it`
  ],
  // Sharing and templates
  'GET /courses/{id}/shares': ['What teachers of other courses may use from this one, and how that came about', TEACH],
  'POST /courses/{id}/shares': [
    'Shares the question bank, a topic, a question or a quiz with a teacher, to read or to edit',
    TEACH
  ],
  'DELETE /shares/{id}': ['Takes a share back', `${TEACH}, or the person it was given to`],
  'GET /my/shares': ['What others shared with you', 'Yourself'],
  'GET /my/shares/{id}/questions': ['The questions that one share opens', 'Yourself'],
  'GET /courses/{id}/quiz-templates': [
    'Settings to start a quiz with: those of Quiz LMS, of the course and your own',
    TEACH
  ],
  'POST /courses/{id}/quiz-templates': ['Saves settings as a template', TEACH],
  'PUT /quiz-templates/{id}': ['Changes a template', 'Whoever it belongs to'],
  'DELETE /quiz-templates/{id}': [
    'Deletes a template. Quizzes that started from it stay as they are',
    'Whoever it belongs to'
  ],
  'DELETE /questions/{id}': ['Takes a question out of the bank', TEACH],
  'POST /questions/{id}/copy': ['Copies a question, also into another course', TEACH],
  'POST /questions/{id}/regrade': ['Grades every answer again with the key as it is now', TEACH],
  // Work and grading
  'GET /courses/{id}/work': [
    'Quizzes, worksheets and readings. Teachers see how many students are done, and students their own state',
    MEMBERS
  ],
  'POST /courses/{id}/work': ['Starts a quiz, worksheet or reading as a draft', TEACH],
  'GET /work/{id}': ['One quiz, worksheet or reading, and for a student the own state', MEMBERS],
  'PATCH /work/{id}': ['Changes texts, times and settings', TEACH],
  'DELETE /work/{id}': ['Deletes work that nobody has handed in yet', TEACH],
  'POST /work/{id}/publish': ['Lets students see it', TEACH],
  'POST /work/{id}/hide': ['Makes it a draft again', TEACH],
  'POST /work/{id}/copy': ['Copies it as a draft, also into another course', TEACH],
  'PUT /work/{id}/questions': ['Sets the questions of a quiz, their order and points', TEACH],
  'POST /work/{id}/extra-time': ['Gives some students or the whole class more minutes', TEACH],
  'GET /work/{id}/clashes': ['Other quizzes that the same students have at that time or on that day', TEACH],
  'GET /work/{id}/live': ['How far everybody is while a quiz runs. It shows no answers', TEACH],
  'GET /work/{id}/results': ['Every score, and how well each question went', TEACH],
  'POST /work/{id}/release': ['Gives the results out, or takes them back', TEACH],
  'GET /work/{id}/answers': ['What everybody wrote to one question', TEACH],
  'GET /work/{id}/submissions': ['What everybody handed in to a worksheet', TEACH],
  'PUT /work/{id}/read': ['Ticks a reading off'],
  'PUT /work/{id}/submission': ['Saves the text of your own hand-in'],
  'POST /work/{id}/submission/files': ['Adds files to your own hand-in', 'Students'],
  'DELETE /work/{id}/submission/files/{fileId}': ['Takes a file out of your own hand-in'],
  'POST /work/{id}/submission/hand-in': ['Hands the worksheet in'],
  'DELETE /work/{id}/submission/hand-in': ['Takes the hand-in back, as long as it is not graded'],
  'POST /submissions/{id}/return': ['Gives a worksheet back with a comment, so that the student can change it', TEACH],
  'PUT /submissions/{id}/points': ['Gives points and a comment for a hand-in', TEACH],
  'POST /work/{id}/attempts': ['Starts a quiz, or goes on with the one that is open'],
  'GET /attempts/{id}': [
    'An attempt. The key is in it only after the results are out',
    'The student, and teachers of the course'
  ],
  'PUT /attempts/{id}/items/{position}': ['Saves the answer to one question'],
  'POST /attempts/{id}/ping': ['Says that the student is still there, and how much time is left'],
  'POST /attempts/{id}/hand-in': ['Hands the quiz in'],
  'PUT /attempts/{id}/items/{position}/points': ['Gives points and a comment for one answer', TEACH],
  'POST /attempts/{id}/approve': ['Lets the result of an attempt count that was held for a check by hand', TEACH],
  'POST /attempts/{id}/reopen': ['Lets a student go on with a quiz that was handed in', TEACH],
  'GET /to-grade': ['Everything that waits for points, over all courses'],
  // Grades
  'PUT /courses/{id}/grades/{userId}': [
    'Sets a grade by hand, for one quiz or worksheet or for the course in percent, or takes it back',
    TEACH
  ],
  'GET /courses/{id}/gradebook': ['Every grade of the course', TEACH],
  'GET /courses/{id}/grades': ['Your own grades in this course'],
  'GET /courses/{id}/grade-groups': ['The groups of grades and their weights', MEMBERS],
  'PUT /courses/{id}/grade-groups': ['Sets the groups and weights. They make 100 percent', TEACH],
  // Attendance
  'GET /courses/{id}/attendance': ['Every list of the course with the marks', TEACH],
  'POST /courses/{id}/attendance': ['Starts a list for a lecture', TEACH],
  'DELETE /attendance/{id}': ['Deletes a list with its marks', TEACH],
  'PUT /attendance/{id}/marks': ['Sets who was there, late, excused or absent', TEACH],
  'POST /attendance/{id}/code': ['Shows a code for some minutes. With zero minutes it closes', TEACH],
  'POST /courses/{id}/check-in': ['Marks you as present with the code from the screen'],
  'GET /courses/{id}/my-attendance': ['Your own attendance in this course'],
  // Messages
  'GET /inbox': ['News and questions that you may read, the newest first'],
  'GET /inbox/unread': ['How many of them are new to you'],
  'POST /inbox/read': ['Marks everything as read'],
  'POST /threads': ['Writes news, a question to the course, or a private message'],
  'GET /threads/{id}': ['A message with its answers', 'Whoever may read it'],
  'PATCH /threads/{id}': ['Changes the title, closes it for answers, or archives it', TEACH],
  'DELETE /threads/{id}': ['Deletes a message with every answer', TEACH],
  'POST /threads/{id}/posts': ['Answers', 'Whoever may read it'],
  'POST /threads/{id}/read': ['Marks a message as read', 'Whoever may read it'],
  'PATCH /posts/{id}': ['Changes what you wrote', 'Whoever wrote it'],
  'DELETE /posts/{id}': ['Deletes one answer', 'Whoever wrote it, and teachers'],
  // People
  'GET /people': ['People by name, role, class, department and state, 50 on a page'],
  'POST /people': ['Adds a person'],
  'PATCH /people': ['Makes the same change for many people, or for nobody if one of them cannot take it'],
  'GET /people/{id}': ['A person with courses, blocks and devices'],
  'PATCH /people/{id}': ['Changes a person, or closes the account'],
  'GET /me/export': ['Everything that is known about you, as a zip with your files', 'Yourself'],
  'GET /people/{id}/export': ['Everything that is known about a person, as a zip with their files'],
  'POST /people/{id}/erase': ['Takes a person out for good. Their points stay without a name, or nothing stays'],
  'DELETE /people/{id}': ['Deletes somebody who has never used Quiz LMS'],
  'POST /people/{id}/blocks': [
    'Blocks somebody from everything, a course, quizzes, worksheets or messages, or has a teacher check their quizzes'
  ],
  'DELETE /people/{id}/blocks/{blockId}': ['Lifts a block'],
  'POST /people/{id}/code': ['Makes a sign-in code that works for an hour'],
  'POST /people/codes': ['Makes sign-in codes for many people at once'],
  'DELETE /people/{id}/devices': ['Signs somebody out everywhere'],
  'GET /people-picker': ['Finds people by name, number or class to add them to a course'],
  'GET /imports': ['The last 50 tables that were read in, with how many rows were left out'],
  'GET /imports/{id}': ['One of them, with the rows that were left out and why'],
  'POST /imports/{id}/done': ['Forgets the rows that were left out'],
  'POST /import': ['Reads in people, courses, members or questions. With "check" it only says what would happen'],
  'POST /pictures': ['Uploads a picture for a text, a person or a course'],
  'GET /pictures/{key}': ['Sends a picture to whoever knows its key'],
  // School
  'GET /school': ['Faculties with their departments and classes, and the terms'],
  'POST /faculties': ['Adds a faculty'],
  'PATCH /faculties/{id}': ['Renames a faculty'],
  'DELETE /faculties/{id}': ['Deletes a faculty without departments'],
  'POST /departments': ['Adds a department'],
  'PATCH /departments/{id}': ['Renames a department'],
  'DELETE /departments/{id}': ['Deletes a department that nobody uses'],
  'POST /classes': ['Adds a class'],
  'PATCH /classes/{id}': ['Changes the year or section of a class'],
  'DELETE /classes/{id}': ['Deletes an empty class'],
  'POST /terms': ['Adds a term'],
  'PATCH /terms/{id}': ['Changes the name or the dates of a term'],
  'DELETE /terms/{id}': ['Deletes a term without courses'],
  'POST /terms/{id}/current': ['Starts a term. The one before ends'],
  'GET /backups': ['The backups, whether the last one worked, and how much room the disk has'],
  'POST /backups': ['Makes a backup right now'],
  'GET /settings': ['Name of the school, time zone, letter grades and maintenance'],
  'PATCH /settings': ['Changes the settings of the school'],
  'GET /activity': ['Who changed what, with the values before and after'],
  'GET /overview': ['Numbers of the school, running quizzes, requests for help, and problems in the data'],
  'POST /overview/ignore': ['Hides a problem in the overview, or shows it again'],
  // Assistant
  'GET /assistant': ['Whether a language model is connected, and which one. It never shows the key'],
  'PUT /assistant/keys/{owner}': ['Connects a language model for yourself or the school, after trying it out'],
  'DELETE /assistant/keys/{owner}': ['Disconnects it'],
  'GET /assistant/use': ['Answers and tokens of the last 30 days'],
  'GET /chats': ['Your own talks with the assistant', 'Yourself'],
  'GET /chats/{id}': ['One of your talks', 'Yourself'],
  'DELETE /chats/{id}': ['Deletes one of your talks', 'Yourself'],
  'POST /assistant/explanation': ['Writes why the answer of a question is right. Nothing is saved'],
  'POST /chats/say': ['Asks the assistant. The answer comes as lines of JSON while it is written', TEACH],
  'GET /courses/{id}/sources': ['What the assistant can read in a course', TEACH],
  'POST /courses/{id}/sources': ['Gives the assistant a text', TEACH],
  'POST /courses/{id}/sources/file': ['Gives the assistant a PDF, Word, PowerPoint or text file', TEACH],
  'DELETE /sources/{id}': ['Takes a document away from the assistant', TEACH],
  'GET /passages/{id}': ['A passage that the assistant named, with its surroundings', TEACH],
  // Other
  'GET /health': ['Says whether the server and its database work'],
  'GET /openapi.json': ['This description in the format of OpenAPI']
};

/** Uploads arrive as a form and not as JSON. The value is the name of the field. */
export const UPLOADS: Record<string, string> = {
  'POST /pictures': 'picture',
  'POST /courses/{id}/pictures': 'files',
  'POST /weeks/{id}/files': 'files',
  'POST /work/{id}/submission/files': 'files',
  'POST /courses/{id}/sources/file': 'file'
};
