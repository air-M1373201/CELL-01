import type { StoryNode, KnowledgeId } from '../../game/types';
import { InvitationsChoice, UpgradeConsole, ProtocolChoice, OrganelleExplorer } from './InteractionsCh1';
import { MultipleChoice, SingleChoice, Report } from './InteractionsCh2';

export function InteractionSwitch({ node, openCard }: {
  node: StoryNode;
  openCard: (id: KnowledgeId) => void;
}) {
  if (node.kind === 'explore') return <OrganelleExplorer />;
  const id = node.questionId;
  switch (id) {
    case 'Q01': return <InvitationsChoice />;
    case 'Q02': return <UpgradeConsole />;
    case 'Q03-1': return <ProtocolChoice />;
    case 'Q04':
    case 'Q08': return <MultipleChoice key={id} id={id} />;
    case 'Q05': return <Report openCard={openCard} />;
    case 'Q06-1':
    case 'Q06-2':
    case 'Q06-3':
    case 'Q07': return <SingleChoice key={id} id={id} />;
    default: return null;
  }
}
