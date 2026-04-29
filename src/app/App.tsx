import { useState } from 'react';
import { Send, Code2, FileCode, Sparkles } from 'lucide-react';

interface Message {
  id: string;
  type: 'question' | 'answer';
  content: string;
  codeReferences?: CodeReference[];
  timestamp: Date;
}

interface CodeReference {
  file: string;
  lines: string;
  code: string;
}

const policyKnowledgeBase: Record<string, { answer: string; references: CodeReference[] }> = {
  '정산': {
    answer: '정산 완료 조건은 다음과 같습니다:\n\n1. 주문 상태가 "배송완료"여야 함\n2. 배송완료 후 7일이 경과해야 함\n3. 구매확정이 완료되어야 함\n4. 환불/취소 요청이 없어야 함\n5. 판매자의 정산 계좌가 등록되어 있어야 함\n\n이 모든 조건이 충족되면 자동으로 정산 처리됩니다.',
    references: [
      {
        file: 'src/services/settlement/SettlementService.ts',
        lines: '45-62',
        code: `function canSettle(order: Order): boolean {
  return (
    order.status === 'DELIVERED' &&
    daysSince(order.deliveredAt) >= 7 &&
    order.isPurchaseConfirmed &&
    !order.hasRefundRequest &&
    order.seller.hasPaymentAccount
  );
}`
      },
      {
        file: 'src/models/Settlement.ts',
        lines: '12-18',
        code: `interface SettlementCondition {
  orderStatus: 'DELIVERED';
  waitingDays: 7;
  requirePurchaseConfirm: true;
  requireValidAccount: true;
}`
      }
    ]
  },
  '환불': {
    answer: '환불 정책은 다음과 같습니다:\n\n1. 단순 변심: 배송 완료 후 7일 이내 가능 (배송비 고객 부담)\n2. 상품 하자: 배송 완료 후 30일 이내 가능 (배송비 판매자 부담)\n3. 배송 전 취소: 100% 환불\n4. 디지털 상품: 다운로드 전까지만 환불 가능\n5. 맞춤 제작 상품: 제작 시작 전까지만 환불 가능\n\n환불 처리는 영업일 기준 3~5일 소요됩니다.',
    references: [
      {
        file: 'src/services/refund/RefundPolicy.ts',
        lines: '23-45',
        code: `class RefundPolicy {
  canRefund(order: Order, reason: RefundReason): boolean {
    if (reason === 'CHANGE_OF_MIND') {
      return daysSince(order.deliveredAt) <= 7;
    }
    if (reason === 'DEFECTIVE') {
      return daysSince(order.deliveredAt) <= 30;
    }
    if (order.type === 'DIGITAL') {
      return !order.isDownloaded;
    }
    return true;
  }
}`
      }
    ]
  },
  '회원등급': {
    answer: '회원 등급 기준은 다음과 같습니다:\n\n1. 브론즈: 신규 가입 (0원 이상)\n2. 실버: 최근 1년간 누적 구매금액 50만원 이상\n3. 골드: 최근 1년간 누적 구매금액 200만원 이상\n4. 플래티넘: 최근 1년간 누적 구매금액 500만원 이상\n5. 다이아몬드: 최근 1년간 누적 구매금액 1,000만원 이상\n\n등급별 혜택:\n- 브론즈: 0%\n- 실버: 2% 적립\n- 골드: 3% 적립 + 무료배송\n- 플래티넘: 5% 적립 + 무료배송 + 우선 CS\n- 다이아몬드: 7% 적립 + 무료배송 + 전담 매니저',
    references: [
      {
        file: 'src/models/User/MembershipTier.ts',
        lines: '8-28',
        code: `enum MembershipTier {
  BRONZE = 'BRONZE',
  SILVER = 'SILVER',
  GOLD = 'GOLD',
  PLATINUM = 'PLATINUM',
  DIAMOND = 'DIAMOND'
}

const TIER_THRESHOLDS = {
  BRONZE: 0,
  SILVER: 500000,
  GOLD: 2000000,
  PLATINUM: 5000000,
  DIAMOND: 10000000
};`
      }
    ]
  },
  '포인트': {
    answer: '포인트 적립 및 사용 정책:\n\n적립:\n- 구매 확정 시 결제 금액의 1~7% 적립 (등급별 차등)\n- 리뷰 작성 시 500P 추가 적립 (포토 리뷰는 1,000P)\n- 친구 추천 시 3,000P 적립\n\n사용:\n- 1P = 1원\n- 최소 사용 금액: 1,000P\n- 최대 사용 비율: 결제 금액의 30%\n- 유효기간: 적립일로부터 1년\n\n주의사항:\n- 부분 취소 시 사용한 포인트 비례 환급\n- 전체 취소 시 사용한 포인트 100% 복구',
    references: [
      {
        file: 'src/services/point/PointService.ts',
        lines: '15-35',
        code: `class PointService {
  calculateEarnedPoints(amount: number, tier: MembershipTier): number {
    const rate = TIER_POINT_RATES[tier];
    return Math.floor(amount * rate);
  }

  canUsePoints(points: number, orderAmount: number): boolean {
    return (
      points >= 1000 &&
      points <= orderAmount * 0.3
    );
  }
}`
      }
    ]
  }
};

const exampleQuestions = [
  '정산 완료 조건이 뭐야?',
  '환불 정책 알려줘',
  '회원 등급은 어떻게 나눠져?',
  '포인트는 어떻게 사용하나요?'
];

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const handleSend = () => {
    if (!input.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'question',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    setTimeout(() => {
      const matchedPolicy = Object.entries(policyKnowledgeBase).find(([key]) =>
        input.includes(key)
      );

      const answer = matchedPolicy
        ? matchedPolicy[1].answer
        : '죄송합니다. 해당 질문에 대한 정책을 찾을 수 없습니다. 다른 키워드로 질문해주세요.\n\n예시: "정산", "환불", "회원등급", "포인트"';

      const references = matchedPolicy ? matchedPolicy[1].references : undefined;

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'answer',
        content: answer,
        codeReferences: references,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, aiMessage]);
      setIsTyping(false);
    }, 1000);
  };

  const handleExampleClick = (question: string) => {
    setInput(question);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 flex flex-col">
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-lg">
              <Code2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">서비스 정책 검색</h1>
              <p className="text-sm text-gray-600">코드 기반으로 서비스 정책을 찾아드립니다</p>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 flex flex-col">
        {messages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center">
            <div className="text-center mb-8">
              <Sparkles className="w-16 h-16 text-blue-600 mx-auto mb-4" />
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                무엇이든 물어보세요
              </h2>
              <p className="text-gray-600">
                코드에 구현된 서비스 정책을 자연어로 질문하세요
              </p>
            </div>

            <div className="w-full max-w-2xl">
              <p className="text-sm text-gray-700 font-medium mb-3">예시 질문:</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {exampleQuestions.map((question, index) => (
                  <button
                    key={index}
                    onClick={() => handleExampleClick(question)}
                    className="p-4 bg-white rounded-lg border border-gray-200 hover:border-blue-400 hover:shadow-md transition-all text-left group"
                  >
                    <span className="text-sm text-gray-700 group-hover:text-blue-600">
                      {question}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto mb-6 space-y-6">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.type === 'question' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-3xl ${
                    message.type === 'question'
                      ? 'bg-blue-600 text-white rounded-2xl rounded-tr-sm'
                      : 'bg-white border border-gray-200 rounded-2xl rounded-tl-sm'
                  } px-5 py-4 shadow-sm`}
                >
                  <p className="whitespace-pre-wrap">{message.content}</p>

                  {message.codeReferences && message.codeReferences.length > 0 && (
                    <div className="mt-4 space-y-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                        <FileCode className="w-4 h-4" />
                        관련 코드:
                      </div>
                      {message.codeReferences.map((ref, index) => (
                        <div
                          key={index}
                          className="bg-gray-50 rounded-lg p-4 border border-gray-200"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-mono text-blue-600">
                              {ref.file}
                            </span>
                            <span className="text-xs text-gray-500">
                              Lines {ref.lines}
                            </span>
                          </div>
                          <pre className="text-xs bg-gray-900 text-gray-100 p-3 rounded overflow-x-auto">
                            <code>{ref.code}</code>
                          </pre>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-white border border-gray-200 rounded-2xl rounded-tl-sm px-5 py-4 shadow-sm">
                  <div className="flex gap-2">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-4">
          <div className="flex gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder="예: 정산 완료 조건이 뭐야?"
              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              disabled={isTyping}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isTyping}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}