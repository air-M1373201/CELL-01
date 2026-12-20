import type { StoryNode } from '../../game/types';
import {
  CollaborationChoice,
  ConsentPanel,
  InvitationsChoice,
  OrganelleExplorer,
  ProtocolChoice,
  UpgradeConsole,
} from './InteractionsCh1';
import {
  IncidentChoice,
  InvestigationArchives,
  LetterComposer,
  PublishChoice,
  ReauthorizeConsole,
  ReportBrowser,
  SafeguardPlanner,
  TrustCalibrator,
} from './InteractionsCh2';

export function InteractionSwitch({ node }: { node: StoryNode }): JSX.Element | null {
  if (node.kind === 'prologue') return <ConsentPanel />;
  if (node.id === 'ch3_explore') return <OrganelleExplorer />;
  if (node.kind !== 'interaction' || !node.questionId) return null;

  switch (node.questionId) {
    case 'Q01':
      return <InvitationsChoice />;
    case 'Q02':
      return <UpgradeConsole />;
    case 'Q03':
      return <CollaborationChoice />;
    case 'Q04':
      return <ProtocolChoice />;
    case 'Q05':
      return <IncidentChoice />;
    case 'Q06':
      return <ReportBrowser />;
    case 'Q07':
      return <PublishChoice />;
    case 'Q08':
    case 'Q09':
    case 'Q10':
    case 'Q11':
    case 'Q12':
    case 'Q14':
      return <TrustCalibrator key={node.questionId} questionId={node.questionId} />;
    case 'Q13':
      return <InvestigationArchives />;
    case 'Q15':
      return <ReauthorizeConsole />;
    case 'Q16':
      return <SafeguardPlanner />;
    case 'Q17':
      return <LetterComposer />;
    default:
      return null;
  }
}
