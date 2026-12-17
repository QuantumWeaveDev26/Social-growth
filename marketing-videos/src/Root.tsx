import React from "react";
import { Composition } from "remotion";
import { Ad, DURATION, FPS } from "./Ad";
import { Ad15, DURATION15, FPS15 } from "./Ad15";
import { Pendulum, DURATION_P, FPS_P } from "./Pendulum";
import { Sports, DURATION_S, FPS_S } from "./Sports";
import { Outreach, DURATION_O, FPS_O } from "./Outreach";
import { SportAd, DURATION_SA, FPS_SA } from "./SportAd";
import { SPORTS } from "./sportsConfig";
import { HeroCine, DURATION_C, FPS_C } from "./HeroCine";
import { QWRebrand, DURATION_R, FPS_R } from "./QWRebrand";
import { BlrAuto, DURATION_B, FPS_B } from "./BlrAuto";
import { ScreenShot, DURATION_SS, FPS_SS } from "./ScreenShot";
import { SportPin, DURATION_P as DUR_PIN, FPS_P as FPS_PIN } from "./SportPin";

export const Root: React.FC = () => (
  <>
    <Composition id="EnquiriesAd916" component={Ad} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} />
    <Composition id="EnquiriesAd45" component={Ad} durationInFrames={DURATION} fps={FPS} width={1080} height={1350} />
    <Composition id="Enquiries15s916" component={Ad15} durationInFrames={DURATION15} fps={FPS15} width={1080} height={1920} />
    <Composition id="Enquiries15s45" component={Ad15} durationInFrames={DURATION15} fps={FPS15} width={1080} height={1350} />
    <Composition id="Pendulum916" component={Pendulum} durationInFrames={DURATION_P} fps={FPS_P} width={1080} height={1920} />
    <Composition id="Pendulum45" component={Pendulum} durationInFrames={DURATION_P} fps={FPS_P} width={1080} height={1350} />
    <Composition id="Sports916" component={Sports} durationInFrames={DURATION_S} fps={FPS_S} width={1080} height={1920} />
    <Composition id="Sports45" component={Sports} durationInFrames={DURATION_S} fps={FPS_S} width={1080} height={1350} />
    <Composition id="Outreach916" component={Outreach} durationInFrames={DURATION_O} fps={FPS_O} width={1080} height={1920} />
    <Composition id="Outreach45" component={Outreach} durationInFrames={DURATION_O} fps={FPS_O} width={1080} height={1350} />
    {Object.keys(SPORTS).flatMap((k) => [
      <Composition key={k + "916"} id={`Sport-${k}-916`} component={SportAd} defaultProps={{ sport: k, audio: `sport_${k}_mix.mp3` }} durationInFrames={DURATION_SA} fps={FPS_SA} width={1080} height={1920} />,
      <Composition key={k + "45"} id={`Sport-${k}-45`} component={SportAd} defaultProps={{ sport: k, audio: `sport_${k}_mix.mp3` }} durationInFrames={DURATION_SA} fps={FPS_SA} width={1080} height={1350} />,
    ])}
    {Object.keys(SPORTS).flatMap((k) => [
      <Composition key={"p" + k + "916"} id={`Pin-${k}-916`} component={SportPin} defaultProps={{ sport: k, audio: "" }} durationInFrames={DUR_PIN} fps={FPS_PIN} width={1080} height={1920} />,
      <Composition key={"p" + k + "45"} id={`Pin-${k}-45`} component={SportPin} defaultProps={{ sport: k, audio: "" }} durationInFrames={DUR_PIN} fps={FPS_PIN} width={1080} height={1350} />,
    ])}
    <Composition id="QWRebrand" component={QWRebrand} durationInFrames={DURATION_R} fps={FPS_R} width={1080} height={1920} />
    <Composition id="BlrAuto" component={BlrAuto} durationInFrames={DURATION_B} fps={FPS_B} width={1080} height={1920} />
    <Composition id="ScreenShot" component={ScreenShot} durationInFrames={DURATION_SS} fps={FPS_SS} width={1080} height={1920} />
    <Composition id="HeroCine169" component={HeroCine} durationInFrames={DURATION_C} fps={FPS_C} width={1920} height={1080} />
    <Composition id="HeroCine916" component={HeroCine} durationInFrames={DURATION_C} fps={FPS_C} width={1080} height={1920} />
  </>
);
