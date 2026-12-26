import {describe,it,expect} from "vitest";
import {cleanJainFilters,isYes,statedBudget} from "../lib/agent/turn";

describe("human confirmation",()=>{
  it.each(["yes"," Confirm ","HAAN"])("accepts the entire reply %s",s=>expect(isYes(s)).toBe(true));
  it.each(["yes but make it two","yes?","please confirm","yesterday","confirm 2","do not confirm"])("keeps %s out of placement",s=>expect(isYes(s)).toBe(false));
});
describe("user-stated monetary cap",()=>{
  it.each([["under 300 that arrives in 30 minutes",300],["my budget is ₹2,500",2500],["within 30 minutes",undefined],["make it two",undefined],["order 10 paneer biryanis",undefined]])("extracts the budget in %s",(text,amount)=>expect(statedBudget(String(text))).toBe(amount));
});


it("Jain profile keeps specific food searches and drops redundant Jain menu keywords", () => {
  const generic:Record<string,unknown>={query:"Jain lunch",cuisine:"Jain",exclude_allergens:["gluten"]};
  cleanJainFilters(generic,"jain");
  expect(generic).toEqual({exclude_allergens:["gluten"]});
  const specific:Record<string,unknown>={query:"Jain paneer",cuisine:"North Indian"};
  cleanJainFilters(specific,"jain");
  expect(specific).toEqual({query:"Jain paneer",cuisine:"North Indian"});
});
