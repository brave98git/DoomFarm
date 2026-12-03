import React from 'react';
import {View} from 'react-native';
import {T,row,C,Tag} from '../components/ui';
import {rupee,fmtDate} from '@doomfarm/domain/data';
import {currentStatus} from '@doomfarm/domain/finance';
import type {FarmRecord} from '@doomfarm/domain/types';
export default function BookingPaymentPage({booking:b}:{booking:FarmRecord}){
 return <View style={{padding:16,borderRadius:16,backgroundColor:'#e9f1e7',gap:12}}><View style={[row,{justifyContent:'space-between',gap:8,flexWrap:'wrap'}]}><T bold>{b.customer}</T><Tag>{currentStatus(b)}</Tag></View><T size={13} color={C.muted}>{fmtDate(b.start)+' – '+fmtDate(b.end)}</T><View style={{borderTopWidth:1,borderColor:'#cbdcc8',paddingTop:12,gap:5}}><T size={13}>Rental payment received (₹)</T><T size={25} bold>{rupee(b.paid)}</T></View></View>
}

