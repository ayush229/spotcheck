import { ReviewList } from "@/components/app/review-list";
import { getHabits, listReviews } from "@/lib/server/queries";
import { requireViewer } from "@/lib/session";

export default async function ReviewsPage() {
  const viewer = await requireViewer();
  const [reviews, habits] = await Promise.all([listReviews(viewer.id), getHabits(viewer.id)]);
  return <ReviewList reviews={reviews} habits={habits} />;
}
