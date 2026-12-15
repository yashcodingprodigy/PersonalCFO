// Educational-only: plain-English insurance glossary + a general claim checklist (port of web PolicyHelp).
import React from 'react';
import { View } from 'react-native';
import { C } from '@/lib/theme';
import { Disclosure, Small, Txt } from '@/components/ui';

const GLOSSARY: [string, string][] = [
  ['Sum assured / sum insured', 'The maximum amount the insurer will pay — your cover size.'],
  ['Premium', 'What you pay (monthly or yearly) to keep the policy active.'],
  ['Deductible', 'The part of a claim you pay yourself before the insurer pays the rest.'],
  ['Co-pay', 'A fixed share (e.g. 10%) of each health claim you always pay.'],
  ['Waiting period', 'Time after buying before certain claims (e.g. pre-existing illness) are covered.'],
  ['Rider / add-on', 'An optional extra cover you bolt onto the base policy for a bit more premium.'],
  ['IDV', 'Insured Declared Value — your vehicle’s current market value, the max a motor policy pays if it’s totalled/stolen.'],
  ['No-Claim Bonus (NCB)', 'A discount on motor renewal for every year you don’t claim.'],
  ['Free-look period', 'A short window after buying to cancel for a refund if you change your mind.'],
  ['Grace period', 'Extra days to pay a missed premium before the policy lapses.'],
  ['Nominee', 'The person who receives the payout on a life claim.'],
  ['Exclusions', 'Things the policy specifically does not cover — always read these.'],
];

const CLAIM_STEPS: [string, string][] = [
  ['Tell the insurer early', 'Call the insurer or TPA as soon as you can and note the claim / reference number.'],
  ['Gather documents', 'Policy number + ID, plus proof: hospital bills & discharge summary (health), FIR & repair estimate (motor), or death certificate & policy (life).'],
  ['Cashless or reimbursement', 'For health/motor, use a network hospital/garage for cashless, or pay first and claim back with bills.'],
  ['Submit within the time limit', 'Most claims have a deadline (often 7–30 days) — send the forms and documents before it.'],
  ['Track and follow up', 'Keep the reference number and follow up until it’s settled; escalate to the grievance officer if stuck.'],
];

export function PolicyHelp() {
  return (
    <View style={{ gap: 10 }}>
      <Disclosure title="What your policy words mean" subtitle="Insurance jargon in plain English">
        <View style={{ gap: 10 }}>
          {GLOSSARY.map(([term, meaning]) => (
            <View key={term}><Txt style={{ fontWeight: '700', fontSize: 14 }}>{term}</Txt><Small>{meaning}</Small></View>
          ))}
        </View>
      </Disclosure>
      <Disclosure title="How to make a claim" subtitle="A simple step-by-step for any policy">
        <View style={{ gap: 12 }}>
          {CLAIM_STEPS.map(([step, detail], i) => (
            <View key={step} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.pine900, alignItems: 'center', justifyContent: 'center' }}>
                <Txt noTr style={{ color: C.white, fontSize: 12, fontWeight: '800' }}>{String(i + 1)}</Txt>
              </View>
              <View style={{ flex: 1 }}><Txt style={{ fontWeight: '700', fontSize: 14 }}>{step}</Txt><Small>{detail}</Small></View>
            </View>
          ))}
        </View>
      </Disclosure>
    </View>
  );
}
