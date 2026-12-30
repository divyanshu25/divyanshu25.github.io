# Reinforcement Learning, from First Principles

*A from-scratch primer on how RL works for LLMs. Assumes you've understood pretraining and SFT and nothing past that.*

---

## 1. Where we are, and why SFT isn't enough

By the time you reach RL you've already done two things to the model.

First, **pretraining**: predict the next token over a very large amount of internet text. The model learns language, facts, reasoning patterns, a rough world model. This takes months of compute and produces a base model that can complete sentences but has no idea it's supposed to be an assistant.

Second, **SFT (supervised fine-tuning)**: take that base model and show it a few thousand curated `(conversation, ideal_response)` pairs. You do next-token prediction again, but now only on the assistant's tokens. The model learns the *format* of being helpful: turn-taking, following instructions, answering questions instead of just continuing the text.

Both of these are the same thing under the hood. **Imitation.** You show the model a target string and say "make this string more likely." Both use cross-entropy loss.

That works well up to a point. But imitation can only be as good as your data.

> **Note:** Throughout this post we'll use **GSM8K** as our running example. It's a simple problem that suits RL well. GSM8K is a dataset of 8,500 grade-school math word problems. Each one has a plain English question and a single integer answer. A typical problem looks like this:

> **Question:** James has 3 bags of apples. Each bag has 6 apples. He eats 4 apples. How many apples does he have left?
>
> **Model's response:** James starts with 3 × 6 = 18 apples. After eating 4, he has 18 - 4 = 14. `#### 14`

The `####` marker is GSM8K's convention for the final answer. The model can write whatever reasoning it likes before it, we only check the number after `####`.

Now here's the problem with SFT on this task. What we actually want is for the model to **reason its way to the correct final number**. But there are hundreds of valid reasoning paths to any given answer. We might have one demonstration in our training data showing one particular path. SFT trains the model to copy *that path*. If the model tries a slightly different sequence of steps and gets the right answer, SFT would penalize it, because those aren't the exact tokens in the training example.

More fundamentally: the thing we actually care about is a property of the *outcome*, **"is the final number correct?"**, not a property of any particular string. SFT has no way to express that. SFT's only question is *"does the output match the target?"*, whereas we care about *"is the output correct?"*

RL is the answer. Instead of showing the model the right answer, you let it try, and then tell it whether it was right.

```
SFT:   here is the correct answer, make it more likely.   (imitation)
RL:    try to answer. I'll tell you if you were right.    (trial and error)
       now make the things that worked more likely.
```

That's the whole idea. The rest of this post is deriving exactly how to do the last line.

> **Note**: This is where Andrej Karpathy's observation that **RL is like sucking supervision through a straw** feels most apt. The model's trajectory can be completely nonsensical, but as long as it lands on the right answer, RL will still reward it. Addressing that issue, though, is beyond the scope of this article.

---

## 2. The setup: turning a chat model into an RL agent

We need to recast "answer a math question" as something RL can work with. The vocabulary of RL is: **policy**, **action**, **trajectory**, **reward**.

- The **policy** is the model itself. Given a context, it outputs a probability distribution over the next token. Call it $\pi_\theta(\text{token} \mid \text{context})$ where $\theta$ are the model's weights. The policy *is* the network.
- An **action** is sampling one token from that distribution.
- A **trajectory** is a full rollout: start from the question, sample token after token until the model emits `<|assistant_end|>`. That sequence of tokens is one complete attempt at the problem.
- The **reward** is a single number we hand back *after* the trajectory finishes, scoring how good the attempt was.

For GSM8K the reward is simple:

```python
def reward(self, conversation, assistant_response):
    is_correct = self.evaluate(conversation, assistant_response)
    return float(is_correct)   # 1.0 if final number matches, else 0.0
```

That's it. We parse the number after the `####` marker out of the model's completion, compare it to ground truth, and return `1.0` or `0.0`. Notice what we are **not** doing: we are not checking whether the reasoning matches, not scoring partial credit, not looking at style. The model is free to reason however it likes; we only grade the final answer. This is the thing SFT structurally could not do.

> **A note on what makes a good reward.** GSM8K makes this easy: the answer is a number, so it's *automatically verifiable*. We can check correctness with a regex, no human and no second model in the loop. This is why math and code are the most common tasks for LLM RL: the reward is cheap, objective, and hard to game. The moment your reward needs a human or a learned reward model to judge it, everything gets harder and more expensive. We'll stick to the easy, verifiable case on purpose.

---

## 3. The core question: which tokens get credit?

Say we let the model attempt a problem and it produces a 200-token solution that arrives at the right answer. Reward = 1.0.

Now what? We want to "make this work more likely." But the model didn't make one decision: it made 200 decisions, one per token. Which of those 200 tokens deserve credit for the success? The early ones that set up the approach? The arithmetic in the middle? The final number?

This is the **credit assignment problem**, and it's the central difficulty of RL. The reward arrives once, at the very end, but it has to be distributed back over every decision that led to it.

The answer that **policy gradients** give is simple: *don't try to be clever about it. Give every token in the trajectory the same credit: the trajectory's total reward.* Scale each token's nudge by how well its rollout did: a good rollout gets a push up, and a zero-reward one gets none. (Pushing bad rollouts down comes in §5.) Average over enough rollouts and the tokens that systematically lead to good outcomes gain probability, while the rest average out as noise.

Let's make that precise.

---

## 4. Deriving the policy gradient (the one piece of math)

### 4.1 What a "gradient" means here

If you've done SFT you already know the training loop: compute a loss, call `.backward()`, the optimizer takes a step. The gradient ($\nabla_\theta$) is just a long vector, one number per weight in the model, that says how the loss changes if you nudge that weight. Gradient *descent* steps against it to reduce the loss.

Here we want to *maximize* reward instead of minimize loss, so we step *along* the gradient instead of against it: **gradient ascent**. Mechanically it's identical: compute a gradient, take a step. The math below is about deriving *what that gradient is*.

---

### 4.2 The objective: maximize expected reward

When we say "maximize expected reward," concretely it means: over many different problems and rollouts, we want the average reward to be as high as possible. In math, if $\tau$ is one rollout (trajectory) and $R(\tau)$ is its reward:

$$J(\theta) = \mathbb{E}_{\tau \sim \pi_\theta}\big[ R(\tau) \big]$$

$\mathbb{E}[\cdot]$ just means "average over many samples." The subscript $\tau \sim \pi_\theta$ says those samples are drawn from our current policy (the model with weights $\theta$).

We want $\nabla_\theta J(\theta)$: the gradient of this average reward with respect to every weight.

---

### 4.3 A simpler idea first, and why we want more

You might think: out of 4 rollouts, if 2 got the answer right (reward=1) and 2 didn't (reward=0), why not just do SFT on the 2 correct ones? Ignore the failures, treat the successes as gold demonstrations, backpropagate normally.

This is a real algorithm (called **rejection sampling fine-tuning (RFT)**) and it works. In fact, with a pure 0/1 reward, REINFORCE (no baseline) is mathematically identical to it: a $R=0$ trajectory multiplies the gradient by zero, so it contributes nothing, and you're left reinforcing only the correct ones.

**But there's a better version.** The failures aren't just noise to be ignored: they're information. A rollout that got the wrong answer is actively telling you "don't do this." If you could also *push down* the probability of incorrect responses, you'd use the full signal from every rollout, not just half of it.

That calls for a gradient that looks like: *(some signed weight) × (push this rollout up or down)*. If the weight is positive, reinforce the rollout. If it's negative, suppress it. The **log-derivative trick** (next section) gives us exactly this form. One thing to be clear about upfront: with a plain 0/1 reward, the number we multiply by is just the reward, so it's either 1 or 0, never negative. So right after deriving the trick, we still won't have suppression of bad rollouts. That arrives in §5, when we replace the raw reward with an **advantage** (reward minus a baseline), which *can* go negative. The trick gives us the right structure; the baseline is what puts negative weights in it.

---

### 4.4 The log-derivative trick (one algebraic identity)

First, one piece of notation. $p_\theta(\tau)$ is the probability that the model generates one specific rollout. The model picks one token at a time, so it is the product of the per-token probabilities:

$$p_\theta(\tau) = \prod_t \pi_\theta(a_t \mid s_t)$$

Here $a_t$ is the token picked at step $t$ and $s_t$ is everything before it. So $\pi_\theta$ is one step, and $p_\theta(\tau)$ is the whole sequence.

The average reward is every possible rollout's reward times its probability, added up. The reward doesn't depend on $\theta$, so the gradient only acts on the probability:

$$J(\theta) = \sum_{\tau} p_\theta(\tau) \, R(\tau) \quad\Rightarrow\quad \nabla_\theta J(\theta) = \sum_{\tau} \nabla_\theta p_\theta(\tau) \, R(\tau)$$

**The problem.** This sum runs over every answer the model could write. With a 50,000-token vocabulary and 200-token answers, that is $50{,}000^{200} \approx 10^{940}$ of them. So we have to sample a few rollouts and average, and that skews the result. Say only answer B is right (reward 1, all others 0), with $p = 0.1$ and $\nabla p = 0.09$. The true gradient is 0.09. But B shows up in only 1 of 10 samples, so the average is $0.09 / 10 = 0.009$. **B's term got shrunk by its own probability.**

**The fix.** Divide each term by its probability. B's term becomes $0.09 / 0.1 = 0.9$, and the average is $0.9 / 10 = 0.09$, which is correct. By the chain rule, $\frac{\nabla p}{p}$ is exactly $\nabla \log p$, or written another way:

$$\nabla_\theta \, p_\theta(\tau) = p_\theta(\tau) \cdot \nabla_\theta \log p_\theta(\tau)$$

That is the log-derivative trick. It turns the gradient into an average we can estimate by sampling:

$$\boxed{\nabla_\theta J(\theta) = \mathbb{E}_{\tau \sim \pi_\theta}\big[ R(\tau)\, \nabla_\theta \log p_\theta(\tau) \big]}$$

---

### 4.5 Breaking the trajectory into tokens

The boxed result has a $\log p_\theta(\tau)$: the log-probability of the *whole trajectory*. But the network doesn't output trajectory probabilities; it outputs per-token policy probabilities $\pi_\theta(a_t \mid s_t)$. So we expand the trajectory term using the relationship from §4.4:

$$p_\theta(\tau) = \prod_{t} \pi_\theta(a_t \mid s_t)$$

where $a_t$ is the token sampled at step $t$ and $s_t$ is everything before it (the context). Taking the log of a product converts it to a sum (the standard $\log(ab) = \log a + \log b$):

$$\log p_\theta(\tau) = \sum_{t} \log \pi_\theta(a_t \mid s_t)$$

This is the key move: the trajectory log-prob is just the **sum of the per-token policy log-probs**, and those are exactly what the network produces. The gradient of a sum is the sum of the gradients:

$$\nabla_\theta \log p_\theta(\tau) = \sum_{t} \nabla_\theta \log \pi_\theta(a_t \mid s_t)$$

---

### 4.6 Putting it together: REINFORCE

Substituting back in:

$$\nabla_\theta J(\theta) = \mathbb{E}\Big[ R(\tau) \cdot \sum_{t} \nabla_\theta \log \pi_\theta(a_t \mid s_t) \Big]$$

Read this one piece at a time:

- $\nabla_\theta \log \pi_\theta(a_t \mid s_t)$: the gradient that would make token $a_t$ *more likely* at step $t$. This is the direction to nudge the weights to assign higher probability to the token that was actually sampled.
- Multiply that direction by $R(\tau)$: the reward for the whole trajectory.
- Sum over every token $t$ in the rollout.
- Average over many rollouts.

In plain English:

> **For every token in the rollout: compute the direction that makes that token more likely, then scale it by the trajectory's reward. If the rollout was good ($R=1$), push all its tokens up. If the reward was zero, do nothing. Repeat over many rollouts.**

That's REINFORCE. The gradient is computable because $\log \pi_\theta(a_t \mid s_t)$ is just the log-probability the model assigns to the token it sampled, something the model computes directly and can backpropagate through.

---

### 4.7 The connection to SFT

For an autoregressive decoder (a GPT-style model), the SFT cross-entropy loss over one sequence is:

$$\mathcal{L}_\text{SFT}(\theta) = -\sum_{t=1}^{T} \log \pi_\theta(a_t \mid a_{<t})$$

where $a_t$ is the target token at position $t$ and $a_{<t}$ is everything before it (the context $s_t$). In practice you average over tokens instead of summing.

Minimizing that loss is the same as maximizing $\sum_t \log \pi_\theta(a_t \mid s_t)$, so its gradient is ${\sum_t \nabla_\theta \log \pi_\theta(a_t \mid s_t)}$: the same per-token term as in REINFORCE. So the per-token gradient in RL is **exactly the same computation as SFT**. The one difference:

```
SFT gradient:    gradient of log π  ×  1           (constant, always reinforce)
RL gradient:     gradient of log π  ×  R(τ)        (scale by reward, varies per rollout)
```

SFT is the special case where every demonstration gets reward = 1 (it's shown as correct by assumption). RL lets the reward vary: good rollouts get reinforced strongly, bad rollouts get little or no push, and the signal is proportional to outcome quality. (Pushing bad rollouts *down* needs the baseline from §5.) **The gradient is the same; only the weight on it changes.**

---

## 5. The variance problem, and the one trick that fixes it

REINFORCE works, but it learns slowly and the training curve is noisy. The gradient from one batch of rollouts can look very different from the next. That is **variance**, and there is a one-line fix.

**The problem.** On GSM8K the reward is 0 or 1, never negative:

- Correct rollout ($R=1$): push its tokens **up**.
- Wrong rollout ($R=0$): do **nothing**.

So the model hears "do more of this" but never "do less of that." It also spends most of its effort on things it already knows. Take a question it gets right 90% of the time and sample 16 rollouts. About 14 are correct, and all 14 get pushed up at full strength. The 2 failures, which have the most to teach, contribute nothing.

The update also depends on luck. One batch might have 16 correct and the next only 12, so the two updates look quite different even though the model hasn't changed. That random difference is the **noise**.

**The fix: subtract a baseline.** Instead of the raw reward, use the reward minus a reference value $b$:

$$\nabla_\theta J = \mathbb{E}\Big[ (R(\tau) - b) \sum_t \nabla_\theta \log \pi_\theta(a_t \mid s_t) \Big]$$

If $b$ is the average reward for the question, then $R(\tau) - b$ says whether this rollout was better or worse than usual. It is called the **advantage**. Better than usual is positive, so the rollout is pushed up. Worse than usual is negative, so it is pushed **down**.

**Where does $b$ come from?** **GRPO** (Group Relative Policy Optimization) uses the simplest choice: sample a **group** of $G$ rollouts for the same question and take their mean reward.

```python
mu = rewards.mean()
advantages = rewards - mu
```

This puts the push where it matters. On an easy question with 15 of 16 correct, the baseline is about 0.94. Each success gets only +0.06, and the one failure gets −0.94. On a hard question with 1 of 16 correct, the one success gets +0.94. The surprising result gets the big push.

![Advantages for an easy question with 15 of 16 rollouts correct and a hard question with 1 of 16 correct: the rare outcome gets the large push](/blog/rl/group_baseline.png)

**Does subtracting $b$ change what we optimize?** No. On average, the term we subtracted is zero:

$$\mathbb{E}\big[b\,\nabla_\theta \log p_\theta(\tau)\big] = b \sum_{\tau} p_\theta(\tau)\,\nabla_\theta \log p_\theta(\tau) = b \sum_{\tau} \nabla_\theta\, p_\theta(\tau) = b\,\nabla_\theta \underbrace{\sum_{\tau} p_\theta(\tau)}_{=\,1} = 0$$

Probabilities always add up to 1, so their total can't change, and its gradient is zero. (The second step is the trick from §4.4, run backwards.) This holds for any $b$ that doesn't depend on the rollout being scored.

**Two details about the real algorithm:**

- **GRPO also divides by the standard deviation** of the group's rewards, so no single question dominates the update.
- **The group mean includes the rollout's own reward**, so $b$ does depend on it a little. This is harmless. The result is exactly $\frac{G-1}{G}$ times what you'd get by averaging only the *other* rollouts, so every advantage shrinks by the same factor and the learning rate absorbs it.

One full training step looks like this:

![The RL training loop: sample a group of attempts, score them, subtract the group mean, update the model, and repeat](/blog/rl/rl_loop.png)

---

## 6. From REINFORCE to GRPO: the family tree

We've already built the core of GRPO: REINFORCE plus a group-mean baseline. The other names you'll see **(TRPO, PPO, DAPO)** aren't separate theories. Each one is the previous algorithm plus a fix for one specific problem.

### 6.1 The family tree: each algorithm fixes a problem in the last one

1. **REINFORCE:** the base algorithm. One gradient step per batch of rollouts.
2. **+ Importance sampling → TRPO:** reuse a batch for several steps, with a limit on how far the policy can move.
3. **+ PPO clip:** replace TRPO's expensive limit with a one-line clamp.
4. **+ Group baseline → GRPO:** replace PPO's second network with the group's mean reward.
5. **+ DAPO tweaks:** four practical fixes for long chain-of-thought training.

![The family tree: REINFORCE, then importance sampling, TRPO, PPO, GRPO and DAPO, each adding one fix to the one before](/blog/rl/family_tree.png)

#### 6.1.1 REINFORCE: the base case

This is the algorithm from §4:

1. **Sample.** Let the model attempt a batch of questions.
2. **Score.** Give each attempt a reward: 1 if the final number is right, else 0.
3. **Update.** Scale each token's gradient by its rollout's reward, add them up, and take a step.

**The limitation: one batch buys one step.** The gradient is only valid for the exact model that generated the rollouts. This is called being **on-policy**. After one step the model has changed, so the rollouts are stale and must be thrown away. If you sampled 16 questions × 16 answers = 256 rollouts, all of that pays for a single update. Generating rollouts is the slow, expensive part, so this is wasteful.

#### 6.1.2 Importance sampling: fixes "a batch is only good for one step"

This isn't an algorithm on its own. It's the fix that TRPO, PPO, GRPO and DAPO are all built on.

We want several gradient steps per batch. But after the first step, the rollouts come from an *older* version of the model, so the gradient is biased. The fix is to reweight each token by how much more or less likely the new model is to pick it:

$$\text{ratio} = \frac{\pi_\text{new}(a)}{\pi_\text{old}(a)}$$

A token that is now 1.5× as likely counts 1.5×. One that is half as likely counts 0.5×. This corrects most of the bias, as long as the new policy stays close to the old one.

The objective changes from `reward · logp` to `reward · ratio`. The gradient barely changes. Using the §4.4 trick, with $\pi_\text{old}$ held constant:

$$\nabla\,\text{ratio} = \frac{\nabla\pi_\text{new}}{\pi_\text{old}} = \text{ratio}\cdot\nabla\log\pi_\text{new}$$

So it's the REINFORCE gradient with the ratio as an extra factor. In code:

```python
logp   = -cross_entropy(logits, targets)   # log π_new, same forward pass as SFT
ratio  = torch.exp(logp - logp_old)        # π_new/π_old; logp_old saved at sampling
pg_obj = (ratio * rewards).sum()           # was: (logp * rewards).sum()
```

On the first step the two models are identical, so every ratio is 1 and this is plain REINFORCE. The ratio only matters from the second step on.

#### 6.1.3 TRPO: fixes "a reused-data step can leap too far"

Reusing a batch creates a new problem. As the model drifts from the one that generated the data, some ratios get huge, and one oversized step can break the model. So we need to limit how far it moves.

A small learning rate isn't a reliable limit. The same change in the weights can barely affect the model at one point in training and wreck it at another. What we need to limit is the change in **behavior**, and we measure that with **KL divergence**.

> **What is KL divergence?** One number for how different two probability distributions are. It is 0 if they are identical and grows as they move apart. It averages the log-ratio of the two probabilities over all tokens $v$ in the vocabulary, weighted by how often $p$ picks each one:
>
> $$\text{KL}(p \,\|\, q) = \sum_{v \in V} p(v)\,\log\frac{p(v)}{q(v)}$$

**TRPO** (Trust Region Policy Optimization) has one rule: **no update may change the policy by more than a fixed KL budget**, say 0.01. It works, but enforcing the budget takes expensive second-order math (the details are in the [original paper](https://arxiv.org/abs/1502.05477)). That cost is why people moved to PPO.

#### 6.1.4 PPO: fixes "TRPO's second-order math is too expensive"

**PPO** (Proximal Policy Optimization) keeps the ratio from §6.1.2 and makes two changes: it uses an **advantage** instead of the raw reward, and it replaces TRPO's math with a simple **clip**.

**1. The advantage, and the critic that produces it**

PPO gets its baseline from a second network, the **critic**. It reads the prompt and the tokens so far and predicts the reward. The advantage is what you actually got minus what the critic predicted. PPO also spreads credit across individual tokens with **GAE** (Generalized Advantage Estimation), which is out of scope here; see the [GAE](https://arxiv.org/abs/1506.02438) and [PPO](https://arxiv.org/abs/1707.06347) papers.

![PPO for LLMs: the policy generates a response; a frozen reference model gives a KL penalty, the reward scores the answer, and a trained critic predicts expected reward; these combine into advantages, the clipped PPO loss updates the policy, and the critic is trained on actual returns](/blog/rl/ppo_models.png)

**2. The clip, a cheap stand-in for TRPO's trust region**

PPO stops rewarding a token once its ratio leaves $[1-\epsilon,\,1+\epsilon]$, which is $[0.8,\,1.2]$ for the usual ${\epsilon = 0.2}$:

$$\mathcal{L}^{\text{PPO}} = \min\!\left(\underbrace{\text{ratio} \cdot A}_{\text{term 1: unclipped}},\ \underbrace{\text{clip}(\text{ratio},\ 1{-}\epsilon,\ 1{+}\epsilon) \cdot A}_{\text{term 2: clipped}}\right)$$

There are four ways a ratio can leave that range:

| Token | Ratio | `min` picks | Result |
|---|---|---|---|
| Good ($A = 1$) | 1.5, moved the right way | min(1.5, **1.2**), clipped | Far enough, stop pushing |
| Good ($A = 1$) | 0.6, moved the wrong way | min(**0.6**, 0.8), unclipped | Push it back up |
| Bad ($A = -1$) | 0.6, moved the right way | min(−0.6, **−0.8**), clipped | Far enough, stop pushing |
| Bad ($A = -1$) | 1.5, moved the wrong way | min(**−1.5**, −1.2), unclipped | Push it back down |

**The clip stops updates that have gone far enough, but never blocks a correction.** That is why the `min` is there. With the clipped term alone, the two wrong-way rows would have zero gradient and the mistakes would stay.

![The PPO objective as a function of the ratio, for a positive and a negative advantage: flat where a helpful update has gone far enough, sloped where a harmful one must be corrected](/blog/rl/ppo_clip.png)

**The payoff** is what we wanted all along: several safe gradient steps from each expensive batch.

**One extra: the KL-to-reference penalty.** The clip limits each round of updates, but over many rounds the model can still drift into text that scores well and reads like nonsense (**reward hacking**). So PPO for LLMs usually keeps a frozen copy of the SFT model and adds a penalty for moving away from it. This is not TRPO's KL. TRPO limits how far you move per update. This one keeps you near where you started.

#### 6.1.5 GRPO: fixes "PPO needs a costly second network (the critic)"

A critic is often as large as the policy, which roughly doubles training memory and compute. It also has to be trained, and early on its predictions are poor, so the policy gets noisy updates.

**GRPO** (Group Relative Policy Optimization) **removes the critic.** The baseline only has to say what is typical for this question, and the group mean from §5 already does that: `rewards - rewards.mean()`. The trade is that you need several rollouts per question. GRPO keeps PPO's clip and usually the KL-to-reference penalty.

#### 6.1.6 DAPO: fixes "scaling up long-reasoning runs"

**DAPO** (Decoupled Clip and Dynamic sampling Policy Optimization, from ByteDance) is GRPO plus four fixes for training long-reasoning models at scale. The full details are in the [DAPO paper](https://arxiv.org/abs/2503.14476).

1. **Clip-Higher.** *Problem:* the clip caps how much a token's probability can grow in one update. The cap is a multiple (1.2×), so a rare token at 1% can only reach about 1% × 1.2 = 1.2%, while a token at 50% can reach 60%. Good but unlikely tokens rise very slowly and the model stops exploring. *Fix:* raise only the upper bound (the paper uses 1.28) and keep the lower one at 0.8.

2. **Dynamic Sampling.** *Problem:* if every answer in a group is right, or every one is wrong, all the advantages are zero and the rollouts are wasted. *Fix:* drop these groups and keep sampling until the batch is full of mixed ones.

3. **Token-Level Loss.** *Problem:* GRPO averages the loss within each response first, so each token in a 500-token response gets a tenth of the weight of one in a 50-token response. Good long reasoning is under-rewarded, and long repetition is under-punished. *Fix:* average over all tokens in the batch.

4. **Overlong Reward Shaping.** *Problem:* a response cut off at the length limit usually gets a penalty, even if its reasoning was good. That adds noise to the reward. *Fix:* leave these responses out of the loss, or use a soft penalty that grows as a response nears the limit.

For short tasks with a clean, checkable reward, you can usually skip these.

#### 6.1.7 DPO: learning from "A is better than B" instead of a reward

DPO isn't the next step after DAPO. It's a side branch for a different kind of data. Every method above needs a score for each answer. For math that's easy: check whether the final number is right. But how do you score "is this summary good?" There is no answer to check against.

What people can do is **compare**. Show them two answers to the same prompt $x$ and they can say which one is better. That gives a pair: a preferred answer $y_w$ (the winner) and a rejected answer $y_l$ (the loser).

There are two ways to train on these pairs:

- **RLHF, two stages.** First train a **reward model** that learns to score answers from the pairs. Then run PPO using those scores as the reward.
- **DPO, one stage.** Skip the reward model and train the LLM directly on the pairs. This is Direct Preference Optimization ([Rafailov et al., 2023](https://arxiv.org/abs/2305.18290)).

**How DPO works.** Keep a frozen copy of the model from before training, called the reference $\pi_\text{ref}$. For each answer, measure how much more likely the current model makes it than the reference did:

$$\Delta(y) = \log \frac{\pi_\theta(y \mid x)}{\pi_\text{ref}(y \mid x)}$$

This is positive if the answer became more likely during training and negative if it became less likely. The loss pushes the winner's $\Delta$ above the loser's:

$$\mathcal{L}_\text{DPO} = -\log \sigma\big(\beta\,[\Delta(y_w) - \Delta(y_l)]\big)$$

Here $\sigma$ is the sigmoid, which turns any number into a value between 0 and 1. An example with $\beta = 1$:

| | $\Delta(y_w)$ | $\Delta(y_l)$ | Difference | $\sigma$ | Loss |
|---|---|---|---|---|---|
| Start of training (model = reference) | 0 | 0 | 0 | 0.50 | 0.69 |
| Winner 2× as likely, loser half as likely | +0.69 | −0.69 | 1.39 | 0.80 | 0.22 |

In each training step, the winner and the loser go through the model as two separate sequences in the same batch: prompt + winner, and prompt + loser. Both also go through the frozen reference. That gives four log-probabilities, which combine into one loss per pair.

> **DPO makes the preferred answer more likely and the rejected one less likely, both compared with where the model started.**

$\beta$ controls how far the model may move from the reference: a larger $\beta$ keeps it closer. It plays the same role as the KL penalty in §6.1.4. In fact, the paper derives this loss from the same goal RLHF has: maximize reward while staying close to the reference.

**The trade-off.** DPO is cheap, because it needs no reward model, no critic and no sampling during training. But it is **offline**: it only learns from the answers already in the dataset. REINFORCE, PPO and GRPO keep generating new answers and learning from them. So DPO is common for preference data, while tasks with checkable answers, like math and code, usually use GRPO or similar methods.

---

## 7. The short version

SFT is imitation, so it's limited by your demonstrations. RL optimizes the *outcome* directly: the model attempts a problem, a reward scores the attempt, and you apply the same cross-entropy gradient as SFT, scaled by that score.

Sample a group of attempts per question and subtract the group's mean reward. This gives the **advantage**: better-than-average attempts are pushed up, worse ones are pushed down, and the updates are less noisy. That is the core idea of GRPO.

Everything else (the importance ratio, the trust region, the PPO clip, the critic, the DAPO tweaks) fixes a problem that only shows up at a particular scale or setting, so add each one when you hit that problem. If you can't score answers but can compare them, use DPO.

```
pretraining   ->  learn language           (imitate the internet)
SFT           ->  learn to be an assistant (imitate good answers)
RL            ->  learn to be RIGHT        (try, get scored, reinforce what worked)
```
