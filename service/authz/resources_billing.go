package authz

const (
	ResourceRedemption       = "redemption"
	ResourceSubscriptionPlan = "subscription_plan"
)

var (
	RedemptionRead        = Permission{Resource: ResourceRedemption, Action: ActionRead}
	RedemptionWrite       = Permission{Resource: ResourceRedemption, Action: ActionWrite}
	SubscriptionPlanWrite = Permission{Resource: ResourceSubscriptionPlan, Action: ActionWrite}
)

// Codes and plans can credit any account, the administrator's own included,
// which the rank rule on quota changes otherwise forbids. They are therefore
// off for administrators until the root user grants them. Reading codes counts
// too: the list shows unused codes that anyone can redeem.
func init() {
	RegisterResource(ResourceDefinition{
		Resource: ResourceRedemption,
		LabelKey: "Redemption codes",
		Actions: []ActionDefinition{
			{
				Action:         ActionRead,
				LabelKey:       "View redemption codes",
				DescriptionKey: "List all redemption codes, including unused ones that can still be redeemed.",
			},
			{
				Action:         ActionWrite,
				LabelKey:       "Manage redemption codes",
				DescriptionKey: "Create, edit, and delete redemption codes.",
			},
		},
	})
	RegisterResource(ResourceDefinition{
		Resource: ResourceSubscriptionPlan,
		LabelKey: "Subscription Plans",
		Actions: []ActionDefinition{{
			Action:         ActionWrite,
			LabelKey:       "Manage subscription plans",
			DescriptionKey: "Create, edit, enable, and disable plans, and reset the usage of everyone on a plan.",
		}},
	})
}
