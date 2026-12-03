import React from 'react';
import {View} from 'react-native';
import {Tractor} from 'lucide-react-native';
import {C,T,row,IconBox,Tag} from '../components/ui';
import type {FarmRecord} from '@doomfarm/domain/types';
import {rupee} from '@doomfarm/domain/data';
export default function EquipmentDetailsPage({equipment:e}:{equipment:FarmRecord}){
 return <View style={{backgroundColor:'#ecf1df',padding:16,borderRadius:16,gap:12}}><View style={[row,{gap:12}]}><IconBox icon={Tractor} size={46} bg="#d7e6bd"/><View style={{flex:1}}><T bold size={17}>{e.category}</T><T color={C.muted} size={13}>{e.location}</T></View>{!!e.condition&&<Tag>{e.condition}</Tag>}</View>{e.listed&&<View style={[row,{gap:6,borderTopWidth:1,borderColor:'#c7d8b9',paddingTop:10}]}><T bold size={24}>{rupee(e.rate)}</T><T color={C.muted}>{'/ '+e.unit}</T></View>}</View>
}

