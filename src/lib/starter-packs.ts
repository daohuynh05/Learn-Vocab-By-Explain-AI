import type { ConfusableWord } from '@/lib/types';

export interface StarterPackWord {
  term: string;
  ipa: string;
  pos: string[];
  meaningVi: string;
  meaningEn: string;
  nuance: string;
  collocations: string[];
  examples: string[];
  confusableWords: ConfusableWord[];
  contextSentence: string;
  tags: string[];
}

export interface StarterPack {
  id: string;
  name: string;
  description: string;
  color: string;
  level: string;
  words: StarterPackWord[];
}

export const STARTER_PACKS: StarterPack[] = [
  {
    id: 'ielts-core',
    name: 'IELTS Core — Học thuật & Viết luận',
    description: 'Những từ vựng tần suất cao giúp nâng band Writing & Speaking tự nhiên.',
    color: '#059669',
    level: 'B2–C1',
    words: [
      {
        term: 'resilient',
        ipa: '/rɪˈzɪl.jənt/',
        pos: ['adj'],
        meaningVi: 'kiên cường, có khả năng phục hồi nhanh sau khó khăn',
        meaningEn: 'able to recover quickly from difficulties, setbacks, or shocks',
        nuance: 'Mang sắc thái tích cực mạnh; dùng được cho cả con người, cộng đồng và hệ thống kinh tế/kỹ thuật.',
        collocations: ['remarkably resilient', 'resilient economy', 'build resilience'],
        examples: [
          'Local businesses proved remarkably resilient during the downturn.',
          'Children are often more resilient than adults expect.',
        ],
        confusableWords: [
          { word: 'stubborn', difference: 'Stubborn là cứng đầu, không chịu thay đổi; resilient là linh hoạt vượt qua khó khăn.' },
        ],
        contextSentence: 'Small teams often stay more resilient when market priorities shift overnight.',
        tags: ['ielts', 'core'],
      },
      {
        term: 'mitigate',
        ipa: '/ˈmɪt.ɪ.ɡeɪt/',
        pos: ['v'],
        meaningVi: 'giảm nhẹ, làm dịu bớt mức độ nghiêm trọng của rủi ro/tác hại',
        meaningEn: 'to make something harmful, unpleasant, or bad less severe or serious',
        nuance: 'Trang trọng (formal), hầu như luôn đi với tân ngữ tiêu cực (risk, impact, damage, effect). Không dùng với thứ tích cực.',
        collocations: ['mitigate risk', 'mitigate the impact of', 'mitigating factors'],
        examples: [
          'Planting urban trees helps mitigate the effects of extreme heat.',
          'We introduced daily backups to mitigate the risk of data loss.',
        ],
        confusableWords: [
          { word: 'eliminate', difference: 'Eliminate là loại bỏ hoàn toàn; mitigate chỉ giảm nhẹ mức độ tác hại.' },
        ],
        contextSentence: 'Governments must invest in early warning systems to mitigate flood damage.',
        tags: ['ielts', 'formal'],
      },
      {
        term: 'ubiquitous',
        ipa: '/juːˈbɪk.wɪ.təs/',
        pos: ['adj'],
        meaningVi: 'có mặt ở khắp mọi nơi, phổ biến đến mức đâu cũng thấy',
        meaningEn: 'seeming to be everywhere or in several places at the same time',
        nuance: 'Trang trọng hơn "everywhere", cực kỳ hữu ích khi bàn về công nghệ, smartphone, mạng xã hội.',
        collocations: ['become ubiquitous', 'ubiquitous presence', 'ubiquitous technology'],
        examples: [
          'QR code payments have become ubiquitous across Vietnam.',
          'Coffee shops are ubiquitous in this neighborhood.',
        ],
        confusableWords: [
          { word: 'common', difference: 'Common là phổ biến nói chung; ubiquitous nhấn mạnh mức độ xuất hiện dày đặc khắp nơi.' },
        ],
        contextSentence: 'Smartphones have become so ubiquitous that few people memorize phone numbers anymore.',
        tags: ['ielts', 'technology'],
      },
      {
        term: 'pragmatic',
        ipa: '/præɡˈmæt.ɪk/',
        pos: ['adj'],
        meaningVi: 'thực tế, thực dụng theo hướng giải quyết vấn đề hiệu quả',
        meaningEn: 'dealing with problems sensibly and realistically rather than theoretically',
        nuance: 'Mang sắc thái tích cực (khôn ngoan, thực tế), khác với "materialistic" (thực dụng vật chất).',
        collocations: ['pragmatic approach', 'pragmatic solution', 'take a pragmatic view'],
        examples: [
          'We need a pragmatic approach to shipping the MVP within two weeks.',
          'She is known for her calm, pragmatic leadership style.',
        ],
        confusableWords: [
          { word: 'idealistic', difference: 'Idealistic là lý tưởng hóa; pragmatic tập trung vào những gì khả thi trong thực tế.' },
        ],
        contextSentence: 'Instead of chasing perfection, the team adopted a pragmatic roadmap.',
        tags: ['ielts', 'work'],
      },
      {
        term: 'exacerbate',
        ipa: '/ɪɡˈzæs.ə.beɪt/',
        pos: ['v'],
        meaningVi: 'làm trầm trọng thêm (một vấn đề/tình huống vốn đã xấu)',
        meaningEn: 'to make an existing problem, bad situation, or negative feeling worse',
        nuance: 'Chỉ dùng cho điều tiêu cực vốn đã tồn tại sẵn. Trái nghĩa trực tiếp với "mitigate" và "alleviate".',
        collocations: ['exacerbate the problem', 'exacerbate inequality', 'further exacerbate'],
        examples: [
          'Lack of sleep can exacerbate stress and anxiety.',
          'Rising housing costs have exacerbated social inequality.',
        ],
        confusableWords: [
          { word: 'aggravate', difference: 'Aggravate có nghĩa tương tự nhưng còn có thể mang nghĩa "làm ai đó bực mình" (informal).' },
        ],
        contextSentence: 'Poor communication only exacerbated delays during the product launch.',
        tags: ['ielts', 'formal'],
      },
      {
        term: 'foster',
        ipa: '/ˈfɒs.tər/',
        pos: ['v'],
        meaningVi: 'nuôi dưỡng, thúc đẩy sự phát triển của một ý tưởng/mối quan hệ/văn hóa',
        meaningEn: 'to encourage the development or growth of ideas, feelings, or relationships',
        nuance: 'Dùng rất tự nhiên với danh từ trừu tượng tích cực (innovation, trust, collaboration, creativity).',
        collocations: ['foster innovation', 'foster a sense of belonging', 'foster collaboration'],
        examples: [
          'Open feedback sessions help foster trust within remote teams.',
          'Good schools foster curiosity rather than rote memorization.',
        ],
        confusableWords: [
          { word: 'force', difference: 'Force là ép buộc; foster là tạo môi trường thuận lợi để tự phát triển.' },
        ],
        contextSentence: 'Mentorship programs foster long-term growth for junior engineers.',
        tags: ['ielts', 'work'],
      },
    ],
  },
  {
    id: 'workplace-tech',
    name: 'Tech & Workplace — Giao tiếp Công sở',
    description: 'Cụm từ & từ vựng dùng hằng ngày khi họp team, viết tài liệu và làm sản phẩm.',
    color: '#D97706',
    level: 'B1–B2',
    words: [
      {
        term: 'bottleneck',
        ipa: '/ˈbɒt.əl.nek/',
        pos: ['n'],
        meaningVi: 'nút thắt cổ chai, điểm nghẽn làm chậm toàn bộ quy trình',
        meaningEn: 'a point of congestion in a system that slows down overall progress',
        nuance: 'Dùng cực phổ biến trong kỹ thuật phần mềm, vận hành và quản trị dự án.',
        collocations: ['create a bottleneck', 'remove a bottleneck', 'performance bottleneck'],
        examples: [
          'Manual code review became a major bottleneck before every release.',
          'We profiled the database to find the performance bottleneck.',
        ],
        confusableWords: [
          { word: 'obstacle', difference: 'Obstacle là chướng ngại nói chung; bottleneck nhấn mạnh 1 khâu hẹp làm ùn tắc luồng công việc.' },
        ],
        contextSentence: 'Automating QA tests cleared our biggest deployment bottleneck.',
        tags: ['tech', 'work'],
      },
      {
        term: 'trade-off',
        ipa: '/ˈtreɪd.ɒf/',
        pos: ['n'],
        meaningVi: 'sự đánh đổi (được mặt này thì phải chấp nhận giảm mặt kia)',
        meaningEn: 'a balance achieved between two desirable but incompatible features',
        nuance: 'Cực kỳ tự nhiên khi thuyết trình quyết định thiết kế, sản phẩm hoặc tài chính.',
        collocations: ['a clear trade-off', 'make a trade-off between', 'worth the trade-off'],
        examples: [
          'There is always a trade-off between speed and thoroughness.',
          'Using a serverless stack was a smart trade-off for faster iteration.',
        ],
        confusableWords: [
          { word: 'compromise', difference: 'Compromise nhấn mạnh sự nhượng bộ giữa hai bên; trade-off nhấn mạnh cân nhắc kỹ thuật/lợi ích.' },
        ],
        contextSentence: 'Every architecture choice involves a trade-off between simplicity and flexibility.',
        tags: ['tech', 'work'],
      },
      {
        term: 'iterate',
        ipa: '/ˈɪt.ə.reɪt/',
        pos: ['v'],
        meaningVi: 'cải tiến lặp đi lặp lại qua từng phiên bản nhỏ dựa trên phản hồi',
        meaningEn: 'to repeat a process in order to refine and improve a product step by step',
        nuance: 'Thuật ngữ chuẩn trong startup/product; khác với "repeat" (lặp lại y nguyên không cải tiến).',
        collocations: ['iterate quickly', 'iterate on feedback', 'rapid iteration'],
        examples: [
          'Ship a lean prototype first, then iterate based on real user behavior.',
          'We iterated on the onboarding flow three times this month.',
        ],
        confusableWords: [
          { word: 'repeat', difference: 'Repeat là làm lại giống hệt; iterate là lặp lại kèm cải tiến sau mỗi vòng.' },
        ],
        contextSentence: 'Successful builders launch early and iterate fast.',
        tags: ['tech', 'startup'],
      },
      {
        term: 'streamline',
        ipa: '/ˈstriːm.laɪn/',
        pos: ['v'],
        meaningVi: 'tinh gọn hóa, tối ưu quy trình cho mượt mà và ít bước thừa',
        meaningEn: 'to make a system or process simpler, faster, and more efficient',
        nuance: 'Tích cực và chuyên nghiệp; hay đi với workflow, operations, onboarding.',
        collocations: ['streamline the workflow', 'streamline operations', 'streamlined experience'],
        examples: [
          'The iOS Shortcut streamlines vocabulary capture to a single tap.',
          'We streamlined our approval process from five steps to two.',
        ],
        confusableWords: [
          { word: 'simplify', difference: 'Simplify là làm đơn giản; streamline nhấn mạnh làm trơn tru và hiệu suất cao hơn.' },
        ],
        contextSentence: 'One unified API helps streamline both mobile and browser capture.',
        tags: ['tech', 'work'],
      },
      {
        term: 'aligned',
        ipa: '/əˈlaɪnd/',
        pos: ['adj'],
        meaningVi: 'đồng nhất quan điểm/mục tiêu, cùng nhìn về một hướng',
        meaningEn: 'in agreement and working toward the same goals or standards',
        nuance: 'Rất thông dụng trong môi trường công ty quốc tế ("Are we aligned on this?").',
        collocations: ['stay aligned', 'closely aligned with', 'get everyone aligned'],
        examples: [
          'Let us have a quick sync to make sure design and engineering are aligned.',
          'Our roadmap is closely aligned with customer retention goals.',
        ],
        confusableWords: [
          { word: 'agreed', difference: 'Agreed là đồng ý một điểm; aligned là đồng bộ toàn bộ định hướng và ưu tiên.' },
        ],
        contextSentence: 'After the kickoff meeting, the whole team was finally aligned on scope.',
        tags: ['work', 'communication'],
      },
    ],
  },
];
