import { useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Star, Send, MessageSquare, User, Sparkles } from "lucide-react";
import { getReviews, addReview, addAdminNotification } from "@/integrations/supabase/db";
import type { ReviewItem } from "@/integrations/supabase/domainTypes";

const Reviews = () => {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingReviews, setLoadingReviews] = useState(true);

  useEffect(() => {
    fetchReviewsList();
  }, []);

  useEffect(() => {
    if (profile?.full_name) setName(profile.full_name);
  }, [profile]);

  const fetchReviewsList = async () => {
    setLoadingReviews(true);
    try {
      const data = await getReviews();
      setReviews(data);
    } catch (err) {
      console.error("Error fetching reviews:", err);
    } finally {
      setLoadingReviews(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({ variant: "destructive", title: "Please log in", description: "You must be signed in to leave a review." });
      return;
    }
    if (!message.trim()) {
      toast({ variant: "destructive", title: "Empty review", description: "Please enter your review message." });
      return;
    }

    setLoading(true);
    try {
      const reviewerDisplayName = name.trim() || profile?.full_name || user.email?.split("@")[0] || "Student";
      await addReview({
        user_id: user.id,
        reviewer_name: reviewerDisplayName,
        rating,
        message: message.trim(),
        created_at: new Date().toISOString()
      });

      await addAdminNotification({
        type: "review",
        message: `New ${rating}-star review from ${reviewerDisplayName}: "${message.substring(0, 30)}..."`,
        user_name: reviewerDisplayName,
        user_id: user.id
      });

      toast({ title: "Review Submitted!", description: "Thank you for supporting the StudySpark community." });
      setMessage("");
      setRating(5);
      fetchReviewsList();
    } catch (err: any) {
      toast({ variant: "destructive", title: "Error", description: err.message });
    } finally {
      setLoading(false);
    }
  };

  const averageRating = reviews.length > 0
    ? (reviews.reduce((acc, r) => acc + (r.rating || 5), 0) / reviews.length).toFixed(1)
    : "5.0";

  return (
    <>
      <Helmet>
        <title>Student Reviews & Community Feedback — StudySpark</title>
        <meta
          name="description"
          content="Read verified student reviews, ratings, and testimonials about StudySpark note repositories and exam preparation resources."
        />
        <link rel="canonical" href="https://studysparknote.lovable.app/reviews" />
      </Helmet>

      <div className="min-h-screen py-10">
        <div className="section-container">
          <div className="mb-10 text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-semibold mb-2">
              <Sparkles className="h-3.5 w-3.5" /> Student Feedback & Ratings
            </div>
            <h1 className="mb-2 font-heading text-3xl font-bold text-foreground md:text-4xl">
              Student <span className="text-gradient">Reviews</span>
            </h1>
            <p className="text-muted-foreground text-sm">
              Discover how StudySpark has helped thousands of students prepare for board exams and master their coursework.
            </p>

            <div className="mt-4 inline-flex items-center gap-2 p-2 px-4 rounded-xl bg-card border border-border">
              <div className="flex text-amber-500">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className="h-4 w-4 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <span className="font-heading font-bold text-foreground text-sm">{averageRating} / 5.0</span>
              <span className="text-xs text-muted-foreground">({reviews.length} reviews)</span>
            </div>
          </div>

          {user ? (
            <form
              onSubmit={handleSubmit}
              className="mx-auto mb-12 max-w-lg space-y-4 rounded-2xl border border-border bg-card p-6 md:p-8 shadow-sm"
            >
              <h3 className="font-heading text-lg font-bold text-foreground">Leave a Student Review</h3>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Your Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name or grade"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-foreground">Rating Score</label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      className="p-1 hover:scale-110 transition-transform"
                    >
                      <Star
                        className={`h-7 w-7 transition-colors ${
                          star <= (hoverRating || rating)
                            ? "fill-accent text-accent"
                            : "text-muted-foreground/40"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Your Feedback</label>
                <textarea
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How have StudySpark notes or questions helped you? Share your experience..."
                  rows={4}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-11 gap-2"
              >
                <Send className="h-4 w-4" />
                {loading ? "Submitting Review..." : "Submit Review"}
              </Button>
            </form>
          ) : (
            <div className="mx-auto mb-12 max-w-lg rounded-2xl border border-border bg-card p-6 text-center">
              <MessageSquare className="mx-auto mb-2 h-8 w-8 text-accent" />
              <p className="text-sm text-foreground font-medium mb-1">Want to share your review?</p>
              <p className="text-xs text-muted-foreground mb-3">Please log in or sign up to leave feedback.</p>
              <a href="/auth">
                <Button size="sm" className="gradient-spark text-spark-foreground border-0 text-xs">
                  Log In to Review
                </Button>
              </a>
            </div>
          )}

          {loadingReviews ? (
            <div className="py-20 text-center text-muted-foreground text-sm">
              Loading reviews...
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {reviews.map((review) => (
                <div
                  key={review.id}
                  className="rounded-2xl border border-border bg-card p-6 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent font-bold text-sm">
                        {review.reviewer_name?.charAt(0).toUpperCase() || <User className="h-5 w-5" />}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-foreground">{review.reviewer_name || "Student"}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {new Date(review.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 mb-3">
                      {[...Array(5)].map((_, j) => (
                        <Star
                          key={j}
                          className={`h-4 w-4 ${
                            j < (review.rating || 5) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"
                          }`}
                        />
                      ))}
                    </div>

                    <p className="text-sm text-foreground leading-relaxed">
                      "{review.message || "Great study notes and exam questions!"}"
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loadingReviews && reviews.length === 0 && (
            <div className="py-16 text-center text-muted-foreground text-sm">
              No reviews yet. Be the first to share your feedback!
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default Reviews;
