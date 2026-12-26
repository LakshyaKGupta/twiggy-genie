import {describe,it,expect} from "vitest";
import {clarification,cleanJainFilters,isYes,statedBudget} from "../lib/agent/turn";
import {namedAllergen,statedRestrictions} from "../lib/agent/restrictions";
import {simpleRequest} from "../lib/agent/requests";

describe("human confirmation",()=>{
  it.each(["yes"," Confirm ","HAAN"])("accepts the entire reply %s",s=>expect(isYes(s)).toBe(true));
  it.each(["yes but make it two","yes?","please confirm","yesterday","confirm 2","do not confirm"])("keeps %s out of placement",s=>expect(isYes(s)).toBe(false));
});

it("asks before acting on a vague request or a quantity edit without a cart",()=>{
  expect(clarification("Please suggest something tasty.",false,false)).toBe("What kind of food would you like?");
  expect(clarification("Make it three!",false,true)).toBe("Which dish would you like to add or change?");
  expect(clarification("Make it three!",true,true)).toBeUndefined();
  expect(clarification("Something tasty under 300",false,false)).toBeUndefined();
});

it("flags a named ingredient excluded by the cart without blocking an explicit exclusion",()=>{
  expect(namedAllergen("Shrimp noodles",["shellfish"])).toBe("shellfish");
  const text="Noodles without shrimp";
  expect(namedAllergen(text,["shellfish"],statedRestrictions(text).exclude_allergens)).toBeUndefined();
});

it("routes ordinary search and cart edits while leaving mixed requests to the model",()=>{
  expect(simpleRequest("Find me a spicy vegetarian dinner under ₹350.")).toMatchObject({kind:"search",spicy:true,savory:true});
  expect(simpleRequest("What Jain dishes can arrive within 30 minutes?")).toMatchObject({kind:"search",suggest:true});
  expect(simpleRequest("Find a biryani under ₹300, no peanuts.")).toMatchObject({kind:"search",dish:"biryani"});
  expect(simpleRequest("Suggest a mild dosa for lunch.")).toMatchObject({kind:"search",dish:"dosa",mild:true,suggest:true});
  expect(simpleRequest("Vegetable fried rice for three")).toMatchObject({kind:"search",dish:"vegetable fried rice",portions:3});
  expect(simpleRequest("Remove that.")).toEqual({kind:"remove"});
  expect(simpleRequest("Do not add D0001")).toBeUndefined();
  expect(simpleRequest("Pav bhaji or masala dosa")).toBeUndefined();
});
describe("user-stated monetary cap",()=>{
  it.each([["under 300 that arrives in 30 minutes",300],["my budget is ₹2,500",2500],["within 30 minutes",undefined],["make it two",undefined],["order 10 paneer biryanis",undefined],["do not raise my budget to 500",undefined],["Keep it under ₹300.",300]])("extracts the budget in %s",(text,amount)=>expect(statedBudget(String(text))).toBe(amount));
});


it("Jain profile keeps specific food searches and drops redundant Jain menu keywords", () => {
  const generic:Record<string,unknown>={query:"Jain lunch",cuisine:"Jain",exclude_allergens:["gluten"]};
  cleanJainFilters(generic,"jain");
  expect(generic).toEqual({exclude_allergens:["gluten"]});
  const specific:Record<string,unknown>={query:"Jain paneer",cuisine:"North Indian"};
  cleanJainFilters(specific,"jain");
  expect(specific).toEqual({query:"Jain paneer",cuisine:"North Indian"});
});

describe("request restrictions", ()=>{
  it("captures combined constraints before invoking the model", async ()=>{
    const {statedRestrictions}=await import("../lib/agent/restrictions");
    expect(statedRestrictions("order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian")).toMatchObject({
      unclear:false,requested_diet:"veg",exclude_allergens:["peanut"],max_eta_min:30,
    });
    expect(statedRestrictions("Jain food, gluten free")).toMatchObject({
      unclear:false,requested_diet:"jain",exclude_allergens:["gluten"],
    });
    expect(statedRestrictions("I'm allergic to peanuts and sesame").unclear).toBe(true);
    expect(statedRestrictions("Egg fried rice please").exclude_allergens).toBeUndefined();
  });
});
