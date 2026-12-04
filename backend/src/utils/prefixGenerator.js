const FIRST_NAMES = [
  'james', 'john', 'robert', 'michael', 'david', 'william', 'richard', 'joseph',
  'thomas', 'charles', 'daniel', 'matthew', 'anthony', 'mark', 'steven', 'paul',
  'andrew', 'joshua', 'kenneth', 'kevin', 'brian', 'george', 'timothy', 'ronald',
  'edward', 'jason', 'jeffrey', 'ryan', 'jacob', 'gary', 'nicholas', 'eric',
  'jonathan', 'stephen', 'larry', 'justin', 'scott', 'brandon', 'benjamin', 'samuel',
  'frank', 'gregory', 'raymond', 'alexander', 'patrick', 'jack', 'dennis', 'tyler',
  'aaron', 'adam', 'nathan', 'henry', 'douglas', 'zachary', 'peter', 'kyle',
  'ethan', 'walter', 'noah', 'jeremy', 'christian', 'keith', 'austin', 'sean',
  'dylan', 'arthur', 'lawrence', 'jordan', 'jesse', 'bryan', 'bruce', 'gabriel',
  'logan', 'alan', 'albert', 'wayne', 'vincent', 'mason', 'philip', 'eugene',
  'mary', 'patricia', 'jennifer', 'linda', 'elizabeth', 'barbara', 'susan', 'jessica',
  'sarah', 'karen', 'lisa', 'nancy', 'sandra', 'ashley', 'kimberly', 'emily',
  'donna', 'michelle', 'carol', 'amanda', 'melissa', 'stephanie', 'rebecca', 'laura',
  'cynthia', 'amy', 'angela', 'anna', 'emma', 'nicole', 'helen', 'samantha',
  'katherine', 'christine', 'rachel', 'catherine', 'maria', 'heather', 'diane', 'julie',
  'olivia', 'victoria', 'kelly', 'lauren', 'christina', 'evelyn', 'megan', 'andrea',
  'hannah', 'madison', 'alice', 'julia', 'sophia', 'grace', 'amber', 'danielle',
  'isabella', 'diana', 'natalie', 'charlotte', 'marie', 'kayla', 'alexis', 'chloe',
];

const LAST_NAMES = [
  'smith', 'johnson', 'williams', 'brown', 'jones', 'garcia', 'miller', 'davis',
  'rodriguez', 'martinez', 'lopez', 'wilson', 'anderson', 'thomas', 'taylor', 'moore',
  'jackson', 'martin', 'lee', 'thompson', 'white', 'harris', 'clark', 'lewis',
  'robinson', 'walker', 'young', 'allen', 'king', 'wright', 'scott', 'hill',
  'flores', 'green', 'adams', 'nelson', 'baker', 'hall', 'rivera', 'campbell',
  'mitchell', 'carter', 'roberts', 'turner', 'phillips', 'parker', 'evans', 'edwards',
  'collins', 'stewart', 'morris', 'murphy', 'cook', 'rogers', 'morgan', 'cooper',
  'peterson', 'bailey', 'reed', 'howard', 'kim', 'cox', 'ward', 'richardson',
  'watson', 'brooks', 'wood', 'bennett', 'gray', 'hughes', 'price', 'sanders',
  'myers', 'long', 'ross', 'foster', 'powell', 'jenkins', 'perry', 'russell',
  'sullivan', 'bell', 'coleman', 'butler', 'henderson', 'barnes', 'fisher', 'simmons',
  'jordan', 'patterson', 'hamilton', 'graham', 'reynolds', 'griffin', 'wallace', 'west',
  'cole', 'hayes', 'bryant', 'gibson', 'ellis', 'stevens', 'murray', 'ford',
  'marshall', 'owens', 'harrison', 'kennedy', 'wells', 'chen', 'wang', 'lin',
];

const SEPARATORS = ['.', '.', '_', ''];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomSuffix() {
  const r = Math.random();
  if (r < 0.35) return ''; // 无数字，如 emily.chen
  if (r < 0.75) {
    // 2 位常见数字，如 92、04、88
    return String(Math.floor(Math.random() * 90) + 10);
  }
  if (r < 0.9) {
    // 4 位常见出生年份 1985~2005
    return String(Math.floor(Math.random() * 21) + 1985);
  }
  // 3 位数字
  return String(Math.floor(Math.random() * 900) + 100);
}

export function generateHumanPrefix(prefixBase = '') {
  const first = pick(FIRST_NAMES);
  const last = pick(LAST_NAMES);
  const sep = pick(SEPARATORS);
  const suffix = randomSuffix();

  if (prefixBase) {
    const clean = prefixBase.trim().toLowerCase();
    const joiner = Math.random() < 0.5 ? '.' : '_';
    return `${clean}${joiner}${first}${suffix || Math.floor(Math.random() * 90 + 10)}`;
  }

  return `${first}${sep}${last}${suffix}`;
}
