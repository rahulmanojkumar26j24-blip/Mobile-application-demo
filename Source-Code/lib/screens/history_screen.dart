import 'package:material_ui/material_ui.dart';

import '../models/care_request.dart';
import '../theme/app_theme.dart';
import '../widgets/request_card.dart';
import '../widgets/safety_notice.dart';

class HistoryScreen extends StatelessWidget {
  const HistoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final pastRequests = sampleRequests
        .where((r) => !r.status.isCurrent)
        .toList();

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 28),
      children: [
        Text('Request history', style: textTheme.headlineMedium),
        const SizedBox(height: 4),
        Text(
          'Past completed requests appear with a slate grey strip; cancelled or reported ones use muted red.',
          style: textTheme.bodyMedium?.copyWith(color: AppColors.mutedText),
        ),
        const SizedBox(height: 16),
        const SafetyNotice(compact: true),
        const SizedBox(height: 18),
        for (final request in pastRequests) ...[
          RequestCard(request: request),
          const SizedBox(height: 12),
        ],
      ],
    );
  }
}
