import 'package:material_ui/material_ui.dart';

import '../models/care_request.dart';
import '../theme/app_theme.dart';
import '../widgets/request_card.dart';
import '../widgets/safety_notice.dart';

class RequestsScreen extends StatefulWidget {
  const RequestsScreen({super.key});

  @override
  State<RequestsScreen> createState() => _RequestsScreenState();
}

class _RequestsScreenState extends State<RequestsScreen> {
  String _selectedFilter = 'All';

  static const _filters = [
    'All',
    'Pending',
    'Active',
    'Completed',
    'Cancelled / Reported',
  ];

  List<CareRequest> get _filteredRequests {
    return switch (_selectedFilter) {
      'Pending' => sampleRequests
          .where((r) => r.status == RequestStatus.pending)
          .toList(),
      'Active' => sampleRequests
          .where((r) =>
              r.status == RequestStatus.accepted ||
              r.status == RequestStatus.active)
          .toList(),
      'Completed' => sampleRequests
          .where((r) => r.status == RequestStatus.completed)
          .toList(),
      'Cancelled / Reported' => sampleRequests
          .where((r) =>
              r.status == RequestStatus.cancelled ||
              r.status == RequestStatus.reported)
          .toList(),
      _ => sampleRequests,
    };
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final items = _filteredRequests;

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 28),
      children: [
        Text('All requests', style: textTheme.headlineMedium),
        const SizedBox(height: 4),
        Text(
          'Each card displays a thin left status strip so you can scan updates at a glance.',
          style: textTheme.bodyMedium?.copyWith(color: AppColors.mutedText),
        ),
        const SizedBox(height: 16),
        const SafetyNotice(compact: true),
        const SizedBox(height: 16),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final filter in _filters) ...[
                ChoiceChip(
                  label: Text(filter),
                  selected: _selectedFilter == filter,
                  onSelected: (_) => setState(() => _selectedFilter = filter),
                ),
                const SizedBox(width: 8),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        for (final request in items) ...[
          RequestCard(request: request),
          const SizedBox(height: 12),
        ],
      ],
    );
  }
}
